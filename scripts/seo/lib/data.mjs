/**
 * Derive the small static JSON data files the client reads for client-side
 * fallback rendering (dev server / 404 shell) and the page state embedded in
 * each pre-rendered HTML page.
 *
 * Hub pages are paginated (HUB_PAGE_SIZE items per page) so every indexable
 * CVE is linked from its year hub and severity hub, keeping hub pages light
 * and eliminating orphan pages.
 */
import {
  hubMetaForRoute,
  summarizeCve,
} from '../../../src/seo/metadata.js'
import { severityBucket } from '../../../src/seo/quality.js'
import { ROUTE_NAMES } from '../../../src/seo/routes.js'

export const HUB_PAGE_SIZE = 120
export const KEV_PRELOAD_LIMIT = 50

function riskSort(a, b) {
  const ra = a.risk?.score || 0
  const rb = b.risk?.score || 0
  if (rb !== ra) return rb - ra
  const sa = a.best_cvss?.score || 0
  const sb = b.best_cvss?.score || 0
  if (sb !== sa) return sb - sa
  return String(a.cve_id).localeCompare(String(b.cve_id))
}

export function indexableCves(snapshot) {
  return Object.values(snapshot.cves || {}).filter(c => c.indexable)
}

export function hubBasePath(route) {
  if (route.name === ROUTE_NAMES.YEAR) return `/cve/year/${route.year}/`
  if (route.name === ROUTE_NAMES.SEVERITY) return `/cve/severity/${route.severity}/`
  return '/cve/'
}

export function hubPagePath(basePath, page) {
  return page <= 1 ? basePath : `${basePath}page/${page}/`
}

export function hubSlug(route) {
  const meta = hubMetaForRoute({ ...route, page: undefined })
  const page = Number(route.page || 1)
  return page > 1 ? `${meta.slug}-p${page}` : meta.slug
}

function hubPool(snapshot, route) {
  let pool = indexableCves(snapshot)
  if (route.name === ROUTE_NAMES.YEAR) {
    pool = pool.filter(c => (c.cve_id.match(/^CVE-(\d{4})-/i) || [])[1] === route.year)
  } else if (route.name === ROUTE_NAMES.SEVERITY) {
    pool = pool.filter(c => severityBucket(c.best_cvss?.score) === route.severity)
  }
  return pool
}

/** All hub routes (base + pagination pages) for the snapshot. */
export function listHubRoutes(snapshot) {
  const bases = [{ name: ROUTE_NAMES.CVE_INDEX, path: '/cve/' }]
  const years = (snapshot.stats?.years || []).map(y => y.year).sort((a, b) => b.localeCompare(a))
  for (const year of years) bases.push({ name: ROUTE_NAMES.YEAR, year, path: `/cve/year/${year}/` })
  for (const level of ['critical', 'high', 'medium', 'low']) {
    bases.push({ name: ROUTE_NAMES.SEVERITY, severity: level, path: `/cve/severity/${level}/` })
  }

  const routes = []
  for (const base of bases) {
    const total = hubPool(snapshot, base).length
    const totalPages = Math.max(1, Math.ceil(total / HUB_PAGE_SIZE))
    for (let page = 1; page <= totalPages; page++) {
      const pageSuffix = page > 1 ? String(page) : undefined
      routes.push({
        ...base,
        ...(pageSuffix ? { page: pageSuffix } : {}),
        path: hubPagePath(base.path, page),
      })
    }
  }
  return routes
}

export function buildHubData(snapshot, route) {
  const meta = hubMetaForRoute({ ...route, page: undefined })
  const pool = hubPool(snapshot, route).sort(riskSort)
  const total = pool.length
  const page = Math.max(1, Number(route.page || 1))
  const totalPages = Math.max(1, Math.ceil(total / HUB_PAGE_SIZE))
  const start = (page - 1) * HUB_PAGE_SIZE
  const items = pool.slice(start, start + HUB_PAGE_SIZE).map(cve => ({
    ...summarizeCve(cve),
    risk: cve.risk?.score ?? null,
    priority: cve.risk?.priority || null,
  }))
  const basePath = hubBasePath(route)
  const prevPath = page > 1 ? hubPagePath(basePath, page - 1) : null
  const nextPath = page < totalPages ? hubPagePath(basePath, page + 1) : null
  const pageLabel = totalPages > 1 ? ` — Page ${page} of ${totalPages}` : ''
  return {
    slug: hubSlug(route),
    kind: meta.kind,
    value: meta.value,
    heading: `${meta.heading}${pageLabel}`,
    title: meta.title,
    intro: meta.intro,
    total,
    page,
    totalPages,
    pageSize: HUB_PAGE_SIZE,
    basePath,
    prevPath,
    nextPath,
    items,
    buildDate: snapshot.generatedAt,
  }
}

export function buildHomeData(snapshot) {
  const pool = indexableCves(snapshot)
  const counts = severityCounts(snapshot)
  const latest = [...pool]
    .filter(c => c.published_date)
    .sort((a, b) => String(b.published_date).localeCompare(String(a.published_date)))
    .slice(0, 10)
    .map(c => ({ ...summarizeCve(c), risk: c.risk?.score ?? null }))
  const topCritical = pool
    .filter(c => severityBucket(c.best_cvss?.score) === 'critical')
    .sort(riskSort)
    .slice(0, 8)
    .map(c => ({ ...summarizeCve(c), risk: c.risk?.score ?? null }))
  const kevRecent = (snapshot.kevEntries || []).slice(0, 8).map(e => ({
    cveId: e.cve_id,
    name: e.vulnerability_name || `${e.vendor} ${e.product}`.trim(),
    vendor: e.vendor,
    product: e.product,
    dateAdded: e.date_added,
    ransomware: Boolean(e.known_ransomware_campaign_use),
  }))
  return {
    buildDate: snapshot.generatedAt,
    stats: {
      indexable: pool.length,
      kev: snapshot.stats?.kev || (snapshot.kevEntries || []).length,
      critical: counts.critical,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
      years: (snapshot.stats?.years || []).length,
      epss: snapshot.stats?.epss || 0,
    },
    years: snapshot.stats?.years || [],
    severities: counts,
    latest,
    topCritical,
    kevRecent,
  }
}

export function buildKevFile(snapshot) {
  return {
    generatedAt: snapshot.generatedAt,
    meta: snapshot.kevMeta,
    total: snapshot.kevEntries?.length || 0,
    entries: snapshot.kevEntries || [],
  }
}

export function severityCounts(snapshot) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, unknown: 0 }
  for (const cve of indexableCves(snapshot)) {
    const bucket = severityBucket(cve.best_cvss?.score)
    counts[bucket] = (counts[bucket] || 0) + 1
  }
  return counts
}

/** Write dist/data/*.json (also served by the dev middleware). */
export async function writeDataFiles(outDir, snapshot) {
  const fsp = await import('node:fs/promises')
  const path = await import('node:path')
  const dataDir = path.join(outDir, 'data')
  await fsp.mkdir(path.join(dataDir, 'hub'), { recursive: true })

  await fsp.writeFile(path.join(dataDir, 'home.json'), JSON.stringify(buildHomeData(snapshot)))
  await fsp.writeFile(path.join(dataDir, 'kev.json'), JSON.stringify(buildKevFile(snapshot)))
  for (const route of listHubRoutes(snapshot)) {
    const hub = buildHubData(snapshot, route)
    await fsp.writeFile(path.join(dataDir, 'hub', `${hub.slug}.json`), JSON.stringify(hub))
  }
}
