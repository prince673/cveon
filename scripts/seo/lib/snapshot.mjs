/**
 * Build-time CVE snapshot.
 *
 * Downloads public bulk data once (NVD annual JSON feeds, CISA KEV, FIRST
 * EPSS) into .cache/seo/raw, extracts only the CVEs CVEon publishes pages for
 * (every CVE in the bundled Nuclei index plus every CISA KEV entry), enriches
 * them with EPSS/KEV/risk/quality flags and writes .cache/seo/snapshot.json.
 *
 * The raw feeds and the snapshot are cached so repeated builds are cheap;
 * CI restores the cache between builds.
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import zlib from 'node:zlib'
import { Readable } from 'node:stream'
import { Writable } from 'node:stream'
import { pipeline as streamPipeline } from 'node:stream/promises'
import chain from 'stream-chain'
import { parser } from 'stream-json'
import { pick } from 'stream-json/filters/pick.js'
import { streamArray } from 'stream-json/streamers/stream-array.js'

import { normalizeNvdData } from '../../../src/utils/cveNormalize.js'
import { calculateRiskAssessment } from '../../../src/utils/riskEngine.js'
import { evaluateCveQuality } from '../../../src/seo/quality.js'

const KEV_URLS = [
  'https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json',
  'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
]
const EPSS_URL = 'https://epss.empiricalsecurity.com/epss_scores-current.csv.gz'
const NVD_FEED = year => `https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-${year}.json.gz`

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const NVD_MAX_AGE = 7 * DAY
const FEED_MAX_AGE = 12 * HOUR
const SNAPSHOT_MAX_AGE = 6 * HOUR

const USER_AGENT = 'CVEon-seo-builder/1.0 (static site snapshot; +https://github.com/prince673/cveon)'

function log(...args) {
  console.log('[seo:snapshot]', ...args)
}

async function fileFresh(file, maxAgeMs) {
  try {
    const st = await fsp.stat(file)
    return st.size > 0 && Date.now() - st.mtimeMs < maxAgeMs
  } catch {
    return false
  }
}

async function downloadToFile(url, dest, { maxAgeMs = FEED_MAX_AGE, force = false, retries = 3, allowStale = true } = {}) {
  if (!force && await fileFresh(dest, maxAgeMs)) return dest
  await fsp.mkdir(path.dirname(dest), { recursive: true })
  let lastErr = null
  for (let attempt = 1; attempt <= retries; attempt++) {
    const tmp = `${dest}.part-${process.pid}`
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        headers: { 'User-Agent': USER_AGENT, Accept: '*/*' },
      })
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
      await streamPipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp))
      await fsp.rename(tmp, dest)
      return dest
    } catch (err) {
      lastErr = err
      await fsp.rm(tmp, { force: true }).catch(() => {})
      if (attempt < retries) await new Promise(r => setTimeout(r, 1500 * attempt))
    }
  }
  // Resilience: if a cached copy exists (even stale), use it instead of
  // aborting the whole build when an upstream feed is temporarily down.
  if (allowStale && fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    log(`download failed for ${path.basename(dest)} (${lastErr?.message || lastErr}); using cached copy`)
    return dest
  }
  throw new Error(`Download failed ${url}: ${lastErr?.message || lastErr}`)
}

/** Read the local Nuclei template index (4,956 CVEs) into one map. */
export async function loadNucleiIndex(root) {
  const dir = path.join(root, 'src', 'data', 'nuclei')
  const files = (await fsp.readdir(dir)).filter(f => /^\d{4}\.json$/.test(f))
  const index = {}
  for (const file of files) {
    const raw = JSON.parse(await fsp.readFile(path.join(dir, file), 'utf8'))
    for (const [id, rec] of Object.entries(raw)) {
      if (!Array.isArray(rec) || rec.length < 3) continue
      const cveId = String(id).toUpperCase()
      index[cveId] = { name: rec[0] || '', severity: rec[1] || '', path: rec[2] || '' }
    }
  }
  return index
}

async function loadKev(rawDir, force) {
  let lastErr = null
  for (const url of KEV_URLS) {
    const dest = path.join(rawDir, 'known_exploited_vulnerabilities.json')
    try {
      await downloadToFile(url, dest, { maxAgeMs: FEED_MAX_AGE, force, retries: 2 })
      const json = JSON.parse(await fsp.readFile(dest, 'utf8'))
      if (!Array.isArray(json.vulnerabilities)) throw new Error('unexpected KEV payload')
      return json
    } catch (err) {
      lastErr = err
    }
  }
  const dest = path.join(rawDir, 'known_exploited_vulnerabilities.json')
  if (fs.existsSync(dest)) {
    log('KEV download failed, using cached copy:', lastErr?.message)
    return JSON.parse(await fsp.readFile(dest, 'utf8'))
  }
  throw new Error(`KEV catalog unavailable: ${lastErr?.message}`)
}

function buildKevData(json) {
  const map = {}
  const entries = []
  for (const item of json.vulnerabilities || []) {
    if (!item.cveID) continue
    const id = String(item.cveID).toUpperCase()
    const entry = {
      cve_id: id,
      vendor: item.vendorProject || '',
      product: item.product || '',
      vulnerability_name: item.vulnerabilityName || '',
      date_added: item.dateAdded || null,
      due_date: item.dueDate || null,
      required_action: item.requiredAction || '',
      known_ransomware_campaign_use: item.knownRansomwareCampaignUse === 'Known',
      short_description: item.shortDescription || '',
    }
    map[id] = {
      vendor: entry.vendor,
      product: entry.product,
      vulnerability_name: entry.vulnerability_name,
      date_added: entry.date_added,
      due_date: entry.due_date,
      required_action: entry.required_action,
      known_ransomware_campaign_use: entry.known_ransomware_campaign_use,
      short_description: entry.short_description,
    }
    entries.push(entry)
  }
  entries.sort((a, b) => String(b.date_added || '').localeCompare(String(a.date_added || ''))
    || a.cve_id.localeCompare(b.cve_id))
  return {
    map,
    entries,
    meta: {
      title: json.title || 'CISA Known Exploited Vulnerabilities Catalog',
      catalogVersion: json.catalogVersion || null,
      dateReleased: json.dateReleased || null,
      count: json.count || entries.length,
    },
  }
}

async function loadEpss(rawDir, targetSet, force) {
  const dest = path.join(rawDir, 'epss_scores-current.csv.gz')
  await downloadToFile(EPSS_URL, dest, { maxAgeMs: FEED_MAX_AGE, force })
  const gz = await fsp.readFile(dest)
  const text = zlib.gunzipSync(gz).toString('utf8')
  const map = {}
  let scoreDate = null
  let lines = text.split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (trimmed.startsWith('#')) {
      const m = trimmed.match(/score_date:([^,\s]+)/)
      if (m) scoreDate = m[1]
      continue
    }
    if (trimmed.startsWith('cve,')) continue
    const comma = trimmed.indexOf(',')
    if (comma < 0) continue
    const id = trimmed.slice(0, comma).toUpperCase()
    if (!targetSet.has(id)) continue
    const rest = trimmed.slice(comma + 1).split(',')
    const score = parseFloat(rest[0])
    const percentile = parseFloat(rest[1])
    map[id] = {
      score: Number.isFinite(score) ? score : null,
      percentile: Number.isFinite(percentile) ? percentile : null,
      previous_score: null,
      calculated_at: rest[2] || scoreDate || null,
    }
  }
  return map
}

/** Stream one NVD annual feed and normalize only the target CVEs. */
async function loadNvdYear(rawDir, year, targetSet, force) {
  const dest = path.join(rawDir, `nvdcve-2.0-${year}.json.gz`)
  let downloaded = true
  try {
    await downloadToFile(NVD_FEED(year), dest, { maxAgeMs: NVD_MAX_AGE, force, retries: 3 })
  } catch (err) {
    downloaded = false
    if (!fs.existsSync(dest)) {
      log(`NVD feed ${year} unavailable (${err.message}); skipping`)
      return {}
    }
    log(`NVD feed ${year} download failed (${err.message}); using cached copy`)
  }
  const out = {}
  let matched = 0
  await new Promise((resolve, reject) => {
    const sink = new Writable({
      objectMode: true,
      write(chunk, _enc, cb) {
        try {
          const cve = chunk?.value?.cve
          const id = cve?.id ? String(cve.id).toUpperCase() : null
          if (id && targetSet.has(id) && cve.vulnStatus !== 'Rejected') {
            out[id] = normalizeNvdData(cve)
            matched++
          }
          cb()
        } catch (err) {
          cb(err)
        }
      },
    })
    sink.on('finish', resolve)
    sink.on('error', reject)
    const stream = chain([
      fs.createReadStream(dest),
      zlib.createGunzip(),
      parser(),
      pick({ filter: 'vulnerabilities' }),
      streamArray(),
      sink,
    ])
    stream.on?.('error', reject)
  })
  log(`NVD ${year}: ${matched} target CVEs${downloaded ? '' : ' (cached)'}`)
  return out
}

function computeBestCvss(scores) {
  const valid = (scores || []).filter(s => typeof s.score === 'number' && !Number.isNaN(s.score))
  if (!valid.length) return null
  const best = valid.reduce((max, cur) => (cur.score > max.score ? cur : max), valid[0])
  return {
    version: best.version,
    score: best.score,
    severity: best.severity,
    vector_string: best.vector_string,
  }
}

/** Assemble the snapshot object from all sources. */
export async function buildSnapshot({ root, force = false, forceRaw = false, forceSnapshot = false, quiet = false } = {}) {
  const doForceRaw = forceRaw || force
  const doForceSnapshot = forceSnapshot || force
  const cacheDir = path.join(root, '.cache', 'seo')
  const rawDir = path.join(cacheDir, 'raw')
  const snapshotPath = path.join(cacheDir, 'snapshot.json')
  await fsp.mkdir(rawDir, { recursive: true })

  if (!doForceSnapshot && await fileFresh(snapshotPath, SNAPSHOT_MAX_AGE)) {
    if (!quiet) log('using cached snapshot')
    return JSON.parse(await fsp.readFile(snapshotPath, 'utf8'))
  }

  const nucleiIndex = await loadNucleiIndex(root)
  const kevJson = await loadKev(rawDir, doForceRaw)
  const kev = buildKevData(kevJson)

  const targetSet = new Set([
    ...Object.keys(nucleiIndex),
    ...kev.entries.map(e => e.cve_id),
  ])

  const epssMap = await loadEpss(rawDir, targetSet, doForceRaw)

  const years = [...new Set([...targetSet].map(id => (id.match(/^CVE-(\d{4})-/i) || [])[1]).filter(Boolean))]
    .sort()
  if (!quiet) log(`targets: ${targetSet.size} CVEs across ${years.length} years`)

  const nvdMap = {}
  const concurrency = 3
  let cursor = 0
  async function lane() {
    while (cursor < years.length) {
      const year = years[cursor++]
      const result = await loadNvdYear(rawDir, year, targetSet, doForceRaw)
      Object.assign(nvdMap, result)
    }
  }
  await Promise.all(Array.from({ length: concurrency }, lane))

  const cves = {}
  for (const id of [...targetSet].sort()) {
    const normalized = nvdMap[id] || null
    const kevEntry = kev.map[id] || null
    const nuclei = nucleiIndex[id] || null
    const epss = epssMap[id] || null
    if (!normalized && !kevEntry) continue

    const description = normalized?.description
      || (kevEntry?.short_description ? kevEntry.short_description : '')
    const products = normalized?.products?.length
      ? normalized.products
      : (kevEntry?.vendor && kevEntry?.product ? [`${kevEntry.vendor}:${kevEntry.product}`] : [])
    const cvss_scores = normalized?.cvss_scores || []
    const best_cvss = computeBestCvss(cvss_scores)

    const assembled = {
      cve_id: id,
      description,
      published_date: normalized?.published_date || null,
      modified_date: normalized?.modified_date || null,
      cwes: normalized?.cwes || [],
      products,
      affected: normalized?.affected || [],
      references: normalized?.references || [],
      cvss_scores,
      best_cvss,
      epss: epss || null,
      kev: kevEntry || null,
      exploits: [],
      nuclei: nuclei || null,
    }
    assembled.risk = calculateRiskAssessment(assembled)
    const quality = evaluateCveQuality(assembled)
    assembled.indexable = quality.indexable
    cves[id] = assembled
  }

  const allCves = Object.values(cves)
  const indexable = allCves.filter(c => c.indexable)
  const yearCounts = {}
  for (const cve of indexable) {
    const y = (cve.cve_id.match(/^CVE-(\d{4})-/i) || [])[1]
    if (y) yearCounts[y] = (yearCounts[y] || 0) + 1
  }

  // Health check: never publish a silently degraded snapshot. If NVD feeds
  // failed without a usable cache, coverage drops and the build stops unless
  // explicitly overridden with SEO_ALLOW_DEGRADED=1.
  const cveCount = allCves.length
  const withCvss = allCves.filter(c => typeof c.best_cvss?.score === 'number').length
  const withDesc = allCves.filter(c => String(c.description || '').trim().length >= 20).length
  const kevCovered = kev.entries.filter(e => cves[e.cve_id]).length
  const coverage = {
    targets: targetSet.size,
    records: cveCount,
    targetCoverage: cveCount / Math.max(1, targetSet.size),
    cvssCoverage: withCvss / Math.max(1, cveCount),
    descriptionCoverage: withDesc / Math.max(1, cveCount),
    kevCoverage: kevCovered / Math.max(1, kev.entries.length),
  }
  if (!quiet) {
    log(
      `coverage: targets ${coverage.targetCoverage.toFixed(3)}, CVSS ${coverage.cvssCoverage.toFixed(3)}, ` +
      `description ${coverage.descriptionCoverage.toFixed(3)}, KEV ${coverage.kevCoverage.toFixed(3)}`
    )
  }
  const degraded =
    coverage.targetCoverage < 0.95 ||
    coverage.cvssCoverage < 0.95 ||
    coverage.descriptionCoverage < 0.98 ||
    coverage.kevCoverage < 0.95
  if (degraded) {
    const msg =
      `Snapshot coverage below threshold (targets ${coverage.targetCoverage.toFixed(3)}, CVSS ${coverage.cvssCoverage.toFixed(3)}, ` +
      `description ${coverage.descriptionCoverage.toFixed(3)}, KEV ${coverage.kevCoverage.toFixed(3)}). ` +
      'An upstream feed probably failed without a cached copy. Fix connectivity or set SEO_ALLOW_DEGRADED=1 to publish anyway.'
    if (process.env.SEO_ALLOW_DEGRADED === '1') log('WARNING:', msg)
    else throw new Error(msg)
  }

  const snapshot = {
    generatedAt: new Date().toISOString(),
    kevMeta: kev.meta,
    kevEntries: kev.entries,
    cves,
    stats: {
      targets: targetSet.size,
      total: allCves.length,
      indexable: indexable.length,
      kev: kev.entries.length,
      epss: Object.keys(epssMap).length,
      coverage,
      years: Object.entries(yearCounts)
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([year, count]) => ({ year, count })),
    },
  }
  await fsp.writeFile(snapshotPath, JSON.stringify(snapshot))
  if (!quiet) {
    log(`snapshot written: ${snapshot.stats.indexable} indexable / ${snapshot.stats.total} total CVE records (${(JSON.stringify(snapshot).length / 1048576).toFixed(1)} MB)`)
  }
  return snapshot
}
