#!/usr/bin/env node
/**
 * Full production build with per-page static SEO generation:
 *   1. build/refresh the CVE snapshot (NVD feeds, CISA KEV, FIRST EPSS, Nuclei)
 *   2. Vite client build  → dist/
 *   3. Vite SSR build     → dist-ssr/
 *   4. render every route to its own HTML file with unique head tags + state
 *   5. generate per-page OG images, data endpoints, sitemaps, robots, 404
 *   6. validate titles/descriptions/canonicals/H1/JSON-LD
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..', '..')

function resolveSiteUrl() {
  const explicit = process.env.SITE_URL || process.env.VITE_SITE_URL
  if (explicit) return String(explicit).replace(/\/+$/, '')
  // Vercel provides the public domain of the project; use it automatically so
  // asset URLs (base '/') and canonical URLs point at the Vercel site.
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  if (vercelHost) return `https://${String(vercelHost).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
  return 'https://prince673.github.io/cveon'
}
const SITE_URL = resolveSiteUrl()
// Make Vite, the Vite config and the shared SEO modules agree on the URL/base.
process.env.SITE_URL = SITE_URL
process.env.VITE_SITE_URL = SITE_URL

const t0 = Date.now()
const log = (...a) => console.log('[seo:build]', ...a)
const elapsed = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`

const { build: viteBuild } = await import('vite')
const { buildSnapshot } = await import('./lib/snapshot.mjs')
const {
  buildHomeData,
  listHubRoutes,
  buildHubData,
  writeDataFiles,
} = await import('./lib/data.mjs')
const { escapeJsonForScript } = await import('../../src/seo/head.js')
const { ogImagePath } = await import('../../src/seo/metadata.js')
const { GUIDES, getGuide } = await import('../../src/data/content/guides.js')
const { SITE_PAGES } = await import('../../src/data/content/sitePages.js')
const { ROUTE_NAMES, STATIC_PAGE_ROUTES } = await import('../../src/seo/routes.js')
const { buildGuide } = await import('../../src/utils/guideEngine.js')
const { pickRelatedCves, cveDisplayName } = await import('../../src/seo/content.js')
const { severityBucket } = await import('../../src/seo/quality.js')
const { generateOgImage } = await import('./lib/og.mjs')
const { writeSitemaps } = await import('./lib/sitemap.mjs')

const distDir = path.join(root, 'dist')
const ssrDir = path.join(root, 'dist-ssr')
const cacheDir = path.join(root, '.cache', 'seo')

log(`site: ${SITE_URL}`)

// ── 1. Snapshot ──────────────────────────────────────────────────────────────
process.env.VITE_BUILD_YEAR = String(new Date().getUTCFullYear())
const snapshot = await buildSnapshot({ root, forceSnapshot: process.env.SEO_REFRESH === '1' })
const buildDate = snapshot.generatedAt
log(`snapshot ready (${Object.keys(snapshot.cves).length} CVEs) at ${elapsed()}`)

// ── 2 + 3. Vite builds ───────────────────────────────────────────────────────
log('client build…')
await viteBuild({
  root,
  configFile: path.join(root, 'vite.config.js'),
  logLevel: 'warn',
  build: { outDir: 'dist', emptyOutDir: true },
})
log(`client build done at ${elapsed()}`)

log('ssr build…')
await viteBuild({
  root,
  configFile: path.join(root, 'vite.config.js'),
  logLevel: 'warn',
  build: {
    ssr: 'src/entry-server.jsx',
    outDir: 'dist-ssr',
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: {
      output: {
        entryFileNames: 'entry-server.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
  ssr: { noExternal: true },
})
log(`ssr build done at ${elapsed()}`)

const { renderPage } = await import(
  `${pathToFileURL(path.join(ssrDir, 'entry-server.js')).href}?t=${Date.now()}`
)

// ── Template & HTML assembly ────────────────────────────────────────────────
let template = await fsp.readFile(path.join(distDir, 'index.html'), 'utf8')
const hasMarkers = {
  head: template.includes('<!--seo-head-->'),
  html: template.includes('<!--seo-html-->'),
  state: template.includes('<!--seo-state-->'),
}
if (!hasMarkers.head || !hasMarkers.html || !hasMarkers.state) {
  log('template markers missing in dist/index.html — using fallback injection', hasMarkers)
}

function assembleHtml({ head, html, state, includeState = true }) {
  let out = template
  out = hasMarkers.head
    ? out.replace('<!--seo-head-->', () => head)
    : out.replace('</head>', () => `${head}\n  </head>`)
  out = hasMarkers.html
    ? out.replace('<!--seo-html-->', () => html)
    : out.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`)
  const stateScript = includeState && state
    ? `<script id="__cveon-state__" type="application/json">${escapeJsonForScript(state)}</script>`
    : ''
  out = hasMarkers.state
    ? out.replace('<!--seo-state-->', () => stateScript)
    : (stateScript ? out.replace('</body>', () => `${stateScript}\n</body>`) : out)
  return out
}

// ── Route state builders ────────────────────────────────────────────────────
const homeData = buildHomeData(snapshot)
const kevEntries = snapshot.kevEntries || []
const allCves = Object.values(snapshot.cves)
const indexableCves = allCves.filter(c => c.indexable)

// Related-CVE index (same CWE or product family) for internal linking.
const relatedIndex = { byCwe: new Map(), byProduct: new Map() }
for (const cve of indexableCves) {
  for (const w of cve.cwes || []) {
    if (!w || w.startsWith('NVD-')) continue
    if (!relatedIndex.byCwe.has(w)) relatedIndex.byCwe.set(w, [])
    relatedIndex.byCwe.get(w).push(cve)
  }
  for (const p of cve.products || []) {
    const key = String(p).split(':').slice(0, 2).join(':')
    if (!relatedIndex.byProduct.has(key)) relatedIndex.byProduct.set(key, [])
    relatedIndex.byProduct.get(key).push(cve)
  }
}

function relatedFor(cve) {
  if (!cve.indexable) return []
  const candidates = new Map()
  for (const w of cve.cwes || []) {
    for (const other of relatedIndex.byCwe.get(w) || []) {
      if (other.cve_id !== cve.cve_id) candidates.set(other.cve_id, other)
    }
  }
  for (const p of cve.products || []) {
    const key = String(p).split(':').slice(0, 2).join(':')
    for (const other of relatedIndex.byProduct.get(key) || []) {
      if (other.cve_id !== cve.cve_id) candidates.set(other.cve_id, other)
    }
  }
  return pickRelatedCves(cve, [...candidates.values()], 8)
}

function compactCve(cve) {
  // Keep the embedded hydration state small: the NVD configuration list can
  // run to thousands of CPE nodes for widely deployed products. The rendered
  // page already caps the visible list, and the full record stays on NVD.
  return {
    ...cve,
    affected: (cve.affected || []).slice(0, 40),
    products: (cve.products || []).slice(0, 40),
    references: (cve.references || []).slice(0, 20),
    affectedTotal: (cve.affected || []).length,
    productsTotal: (cve.products || []).length,
    referencesTotal: (cve.references || []).length,
  }
}

function nucleiTemplateFor(cve) {
  if (!cve.nuclei?.path) return null
  return {
    id: cve.cve_id,
    name: cve.nuclei.name,
    severity: cve.nuclei.severity,
    path: cve.nuclei.path,
    url: `https://github.com/projectdiscovery/nuclei-templates/blob/main/${cve.nuclei.path}`,
  }
}

function stateForRoute(route) {
  switch (route.name) {
    case ROUTE_NAMES.HOME:
      return { route, home: homeData, buildDate }
    case ROUTE_NAMES.KEV:
      return {
        route,
        kevEntries: kevEntries.slice(0, 50),
        kevTotal: kevEntries.length,
        buildDate,
      }
    case ROUTE_NAMES.CVE_INDEX:
    case ROUTE_NAMES.YEAR:
    case ROUTE_NAMES.SEVERITY:
      return { route, hub: buildHubData(snapshot, route), buildDate }
    case ROUTE_NAMES.CVE: {
      const cve = snapshot.cves[route.cveId]
      // The full interactive guide is rebuilt on the client from cveData; the
      // static HTML only needs the text of its detection/mitigation steps.
      const fullGuide = buildGuide(cve)
      const seoGuide = {
        detect: (fullGuide.detect || []).slice(0, 5).map(step => ({ t: step.t, b: step.b })),
        mitigate: (fullGuide.mitigate || []).slice(0, 7).map(step => ({ t: step.t, b: step.b })),
      }
      return {
        route,
        cveData: compactCve(cve),
        seoGuide,
        nucleiTemplate: nucleiTemplateFor(cve),
        relatedCves: relatedFor(cve),
        indexable: cve.indexable,
        buildDate,
      }
    }
    default:
      return { route, buildDate }
  }
}

function lastmodFor(route, state) {
  if (route.name === ROUTE_NAMES.CVE) {
    return state.cveData?.modified_date || buildDate
  }
  if (route.name === ROUTE_NAMES.GUIDE) {
    return getGuide(route.slug)?.updated || buildDate
  }
  return buildDate
}

// ── Route table ─────────────────────────────────────────────────────────────
const staticRoutes = [
  { name: ROUTE_NAMES.HOME, path: '/' },
  { name: ROUTE_NAMES.KEV, path: '/kev/' },
  { name: ROUTE_NAMES.BATCH, path: '/batch/' },
  { name: ROUTE_NAMES.COMPARE, path: '/compare/' },
  { name: ROUTE_NAMES.GUIDES, path: '/guides/' },
  ...STATIC_PAGE_ROUTES,
]
const guideRoutes = GUIDES.map(g => ({ name: ROUTE_NAMES.GUIDE, slug: g.slug, path: `/guides/${g.slug}/` }))
const hubRoutes = listHubRoutes(snapshot)
const cveRoutes = allCves
  .map(cve => ({ name: ROUTE_NAMES.CVE, cveId: cve.cve_id, path: `/cve/${cve.cve_id}/` }))
  .sort((a, b) => a.cveId.localeCompare(b.cveId))

const allRoutes = [...staticRoutes, ...guideRoutes, ...hubRoutes, ...cveRoutes]
log(`rendering ${allRoutes.length} routes (${cveRoutes.length} CVE pages, ${allRoutes.length - cveRoutes.length} static/hub/guide pages)`)

// ── Render + write ──────────────────────────────────────────────────────────
const records = []
const ogJobs = []

for (let i = 0; i < allRoutes.length; i++) {
  const route = allRoutes[i]
  const state = stateForRoute(route)
  const { html, head, meta } = await renderPage(route, state)
  const doc = assembleHtml({ head, html, state })
  const outFile = route.path === '/'
    ? path.join(distDir, 'index.html')
    : path.join(distDir, route.path.replace(/^\/+/, ''), 'index.html')
  await fsp.mkdir(path.dirname(outFile), { recursive: true })
  await fsp.writeFile(outFile, doc)

  const h1Count = (html.match(/<h1[\s>]/g) || []).length
  records.push({
    route,
    meta,
    h1Count,
    lastmod: lastmodFor(route, state),
  })
  ogJobs.push({ route, meta, state })
  if ((i + 1) % 250 === 0 || i === allRoutes.length - 1) {
    log(`rendered ${i + 1}/${allRoutes.length} pages (${elapsed()})`)
  }
}

// ── 404 fallback shell (no embedded state → client renders from pathname) ───
const notFoundRoute = { name: ROUTE_NAMES.NOT_FOUND, path: '/404/' }
const nfState = { route: notFoundRoute, buildDate }
const nf = await renderPage(notFoundRoute, nfState)
const nfDoc = assembleHtml({ head: nf.head, html: nf.html, state: null, includeState: false })
await fsp.writeFile(path.join(distDir, '404.html'), nfDoc)

// ── Data endpoints ──────────────────────────────────────────────────────────
await writeDataFiles(distDir, snapshot)
log(`data files written at ${elapsed()}`)

// ── OG images ───────────────────────────────────────────────────────────────
function severityAccent(score) {
  const bucket = severityBucket(score)
  if (bucket === 'critical') return '#f85149'
  if (bucket === 'high') return '#db6d28'
  if (bucket === 'medium') return '#d29922'
  if (bucket === 'low') return '#3fb950'
  return '#58a6ff'
}

const siteFooter = SITE_URL.replace(/^https?:\/\//, '')

function ogDescriptor({ route, meta, state }) {
  const base = { footer: siteFooter }
  switch (route.name) {
    case ROUTE_NAMES.CVE: {
      const cve = state.cveData
      const score = cve.best_cvss?.score
      const badges = []
      if (typeof score === 'number') badges.push({ label: `CVSS ${score.toFixed(1)}`, tone: severityBucket(score) })
      if (cve.kev) badges.push({ label: 'CISA KEV', tone: 'kev' })
      if (cve.nuclei?.name) badges.push({ label: 'Nuclei template', tone: 'info' })
      return {
        ...base,
        eyebrow: 'CVE ANALYSIS',
        title: cve.cve_id,
        subtitle: `${cveDisplayName(cve)}${cve.kev ? ' — confirmed exploited in the wild' : ''}`,
        badges,
        accent: severityAccent(score),
      }
    }
    case ROUTE_NAMES.HOME:
      return {
        ...base,
        eyebrow: 'VULNERABILITY INTELLIGENCE',
        title: 'CVE vulnerability intelligence',
        subtitle: meta.description,
        badges: [
          { label: `${homeData.stats.indexable} CVEs`, tone: 'info' },
          { label: 'CISA KEV', tone: 'kev' },
          { label: 'EPSS risk', tone: 'neutral' },
        ],
        accent: '#58a6ff',
      }
    case ROUTE_NAMES.KEV:
      return {
        ...base,
        eyebrow: 'CISA KEV CATALOG',
        title: 'Known exploited vulnerabilities',
        subtitle: `${state.kevTotal} confirmed exploited CVEs with CVSS, EPSS, detection and remediation links.`,
        badges: [
          { label: `${state.kevTotal} entries`, tone: 'kev' },
          { label: 'Newest first', tone: 'neutral' },
        ],
        accent: '#f85149',
      }
    case ROUTE_NAMES.CVE_INDEX:
    case ROUTE_NAMES.YEAR:
    case ROUTE_NAMES.SEVERITY: {
      const hub = state.hub
      return {
        ...base,
        eyebrow: 'CVE DIRECTORY',
        title: hub.heading,
        subtitle: hub.intro,
        badges: [
          { label: `${hub.total} CVEs`, tone: 'info' },
          { label: 'Ranked by risk', tone: 'neutral' },
        ],
        accent: '#58a6ff',
      }
    }
    case ROUTE_NAMES.GUIDE: {
      const guide = getGuide(route.slug)
      return {
        ...base,
        eyebrow: 'GUIDE',
        title: guide.title,
        subtitle: guide.description,
        badges: [
          { label: guide.category, tone: 'info' },
          { label: `${guide.readingMinutes} min read`, tone: 'neutral' },
        ],
        accent: '#bc8cff',
      }
    }
    case ROUTE_NAMES.GUIDES:
      return {
        ...base,
        eyebrow: 'GUIDES',
        title: 'CVE & vulnerability guides',
        subtitle: meta.description,
        badges: [
          { label: 'CVSS', tone: 'info' },
          { label: 'EPSS', tone: 'info' },
          { label: 'CISA KEV', tone: 'kev' },
        ],
        accent: '#bc8cff',
      }
    case ROUTE_NAMES.BATCH:
    case ROUTE_NAMES.COMPARE: {
      const label = route.name === ROUTE_NAMES.BATCH ? 'Batch CVE analysis' : 'Compare CVEs'
      return {
        ...base,
        eyebrow: 'TOOL',
        title: label,
        subtitle: meta.description,
        badges: [
          { label: 'Browser-side', tone: 'info' },
          { label: 'No uploads', tone: 'neutral' },
        ],
        accent: '#58a6ff',
      }
    }
    default: {
      const page = SITE_PAGES[route.name]
      return {
        ...base,
        eyebrow: page?.title?.toUpperCase() || 'CVEON',
        title: page?.title || meta.title,
        subtitle: page?.description || meta.description,
        badges: [{ label: 'CVEon', tone: 'info' }],
        accent: '#58a6ff',
      }
    }
  }
}

async function runPool(items, concurrency, worker) {
  let cursor = 0
  const lanes = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++
      await worker(items[idx], idx)
    }
  })
  await Promise.all(lanes)
}

const uniqueOg = new Map()
for (const job of ogJobs) {
  const ogPath = ogImagePath(job.route)
  if (!uniqueOg.has(ogPath)) uniqueOg.set(ogPath, ogDescriptor(job))
}
log(`generating ${uniqueOg.size} OG images…`)
let ogDone = 0
await runPool([...uniqueOg.entries()], 6, async ([ogPath, desc]) => {
  await generateOgImage({
    desc,
    cacheDir: path.join(cacheDir, 'og'),
    outFile: path.join(distDir, ogPath.replace(/^\/+/, '')),
  })
  ogDone++
  if (ogDone % 500 === 0 || ogDone === uniqueOg.size) log(`OG images ${ogDone}/${uniqueOg.size} (${elapsed()})`)
})

// ── Sitemaps + robots ───────────────────────────────────────────────────────
const sitemapInfo = await writeSitemaps(distDir, SITE_URL, records, buildDate)
log(`sitemaps: ${sitemapInfo.indexable} indexable URLs in ${sitemapInfo.files.length} sitemap files`)

// ── Validation ──────────────────────────────────────────────────────────────
function validate(records) {
  const errors = []
  const warnings = []
  const titles = new Map()
  const descriptions = new Map()
  const canonicals = new Map()

  for (const rec of records) {
    const { route, meta, h1Count } = rec
    const where = route.path
    if (!meta.title) errors.push(`${where}: missing title`)
    if (!meta.description) errors.push(`${where}: missing description`)
    if (meta.title && meta.title.length > 60) errors.push(`${where}: title too long (${meta.title.length})`)
    if (meta.description && meta.description.length > 160) errors.push(`${where}: description too long (${meta.description.length})`)
    if (meta.description && meta.description.length < 60) warnings.push(`${where}: short description (${meta.description.length})`)
    if (meta.title && meta.title.length > 62) warnings.push(`${where}: title > 62 chars (${meta.title.length})`)

    const indexable = String(meta.robots || '').startsWith('index')
    if (indexable) {
      if (!meta.canonical) errors.push(`${where}: missing canonical on indexable page`)
      if (h1Count < 1) errors.push(`${where}: missing <h1>`)
      if (h1Count > 1) warnings.push(`${where}: ${h1Count} <h1> tags`)
      if (!meta.jsonLd?.length) errors.push(`${where}: missing JSON-LD`)
    }
    if (meta.canonical && !meta.canonical.startsWith(SITE_URL)) {
      errors.push(`${where}: canonical outside site (${meta.canonical})`)
    }

    if (meta.title) {
      if (titles.has(meta.title)) errors.push(`duplicate title "${meta.title}" on ${titles.get(meta.title)} and ${where}`)
      else titles.set(meta.title, where)
    }
    if (meta.description) {
      if (descriptions.has(meta.description)) errors.push(`duplicate description on ${descriptions.get(meta.description)} and ${where}`)
      else descriptions.set(meta.description, where)
    }
    if (meta.canonical) {
      if (canonicals.has(meta.canonical)) errors.push(`duplicate canonical ${meta.canonical}`)
      else canonicals.set(meta.canonical, where)
    }
  }

  const indexableCount = records.filter(r => String(r.meta.robots || '').startsWith('index')).length
  log(`validation: ${records.length} pages (${indexableCount} indexable), ${errors.length} errors, ${warnings.length} warnings`)
  for (const w of warnings.slice(0, 8)) log('warn:', w)
  if (warnings.length > 8) log(`… and ${warnings.length - 8} more warnings`)
  if (errors.length) {
    for (const e of errors.slice(0, 25)) log('ERROR:', e)
    throw new Error(`SEO validation failed with ${errors.length} error(s)`)
  }
  return { indexableCount }
}

const validation = validate(records)

// Remove the temporary SSR bundle — it is not part of the deployed site.
await fsp.rm(ssrDir, { recursive: true, force: true }).catch(() => {})

// ── Summary ─────────────────────────────────────────────────────────────────
log('─────────────────────────────────────────────')
log(`done in ${elapsed()}`)
log(`pages: ${records.length} (${validation.indexableCount} indexable)`)
log(`sitemaps: ${sitemapInfo.files.length} files, ${sitemapInfo.indexable} URLs`)
log(`OG images: ${uniqueOg.size}`)
log(`output: ${distDir}`)
