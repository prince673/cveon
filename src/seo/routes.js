/**
 * Pure route table shared by the static page builder (Node), the SSR entry
 * and the browser app. Paths are app-relative (no deployment base path) and
 * always canonical with a trailing slash, except `/`.
 *
 * Hub pages are paginated: `/cve/page/N/`, `/cve/year/YYYY/page/N/`,
 * `/cve/severity/<level>/page/N/` for N >= 2. Page 1 is the base path.
 */

export const ROUTE_NAMES = {
  HOME: 'home',
  CVE: 'cve',
  CVE_INDEX: 'cve-index',
  YEAR: 'year',
  SEVERITY: 'severity',
  KEV: 'kev',
  BATCH: 'batch',
  COMPARE: 'compare',
  GUIDES: 'guides',
  GUIDE: 'guide',
  ABOUT: 'about',
  METHODOLOGY: 'methodology',
  PRIVACY: 'privacy',
  DISCLAIMER: 'disclaimer',
  NOT_FOUND: 'not-found',
}

export const STATIC_PAGE_ROUTES = [
  { name: ROUTE_NAMES.ABOUT, path: '/about/' },
  { name: ROUTE_NAMES.METHODOLOGY, path: '/methodology/' },
  { name: ROUTE_NAMES.PRIVACY, path: '/privacy/' },
  { name: ROUTE_NAMES.DISCLAIMER, path: '/disclaimer/' },
]

export const SEVERITIES = ['critical', 'high', 'medium', 'low']

const CVE_RE = /^CVE-\d{4}-\d{4,}$/
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const PAGE_RE = /^[1-9]\d*$/

/** Collapse duplicate slashes and guarantee a single trailing slash. */
export function normalizePath(pathname) {
  let p = String(pathname || '/').split('?')[0].split('#')[0]
  if (!p.startsWith('/')) p = `/${p}`
  p = p.replace(/\/{2,}/g, '/')
  if (p.length > 1 && !p.endsWith('/')) p += '/'
  return /^\/index\.html\/?$/i.test(p) ? '/' : p
}

/** Strip a known deployment base prefix from a browser pathname. */
export function stripBase(pathname, base = '/') {
  const p = String(pathname || '/')
  const b = base === '/' ? '/' : `/${String(base).replace(/^\/+|\/+$/g, '')}/`
  if (b === '/') return p || '/'
  if (p === b.slice(0, -1)) return '/'
  if (p.startsWith(b)) return '/' + p.slice(b.length)
  return p
}

/** Parse an app-relative pathname into a route descriptor. */
export function parseRoute(pathname) {
  let decoded = pathname || '/'
  try {
    decoded = decodeURIComponent(decoded)
  } catch {
    // keep raw path on malformed escapes
  }
  const path = normalizePath(decoded)
  const segments = path.split('/').filter(Boolean)
  const notFound = { name: ROUTE_NAMES.NOT_FOUND, path }

  if (segments.length === 0) return { name: ROUTE_NAMES.HOME, path: '/' }

  const [a, b, c, d, e] = segments

  if (segments.length === 1) {
    if (a === 'kev') return { name: ROUTE_NAMES.KEV, path: '/kev/' }
    if (a === 'batch') return { name: ROUTE_NAMES.BATCH, path: '/batch/' }
    if (a === 'compare') return { name: ROUTE_NAMES.COMPARE, path: '/compare/' }
    if (a === 'cve') return { name: ROUTE_NAMES.CVE_INDEX, path: '/cve/' }
    if (a === 'guides') return { name: ROUTE_NAMES.GUIDES, path: '/guides/' }
    const staticPage = STATIC_PAGE_ROUTES.find(r => r.path === `/${a}/`)
    if (staticPage) return { ...staticPage }
    return notFound
  }

  if (segments.length === 2) {
    if (a === 'cve') {
      const id = b.toUpperCase()
      if (CVE_RE.test(id)) return { name: ROUTE_NAMES.CVE, cveId: id, path: `/cve/${id}/` }
      return notFound
    }
    if (a === 'guides' && SLUG_RE.test(b)) {
      return { name: ROUTE_NAMES.GUIDE, slug: b, path: `/guides/${b}/` }
    }
    return notFound
  }

  if (segments.length === 3) {
    if (a === 'cve' && b === 'year' && /^\d{4}$/.test(c)) {
      return { name: ROUTE_NAMES.YEAR, year: c, path: `/cve/year/${c}/` }
    }
    if (a === 'cve' && b === 'severity' && SEVERITIES.includes(c)) {
      return { name: ROUTE_NAMES.SEVERITY, severity: c, path: `/cve/severity/${c}/` }
    }
    // /cve/page/N/ — N must be >= 2 (page 1 is /cve/)
    if (a === 'cve' && b === 'page' && PAGE_RE.test(c) && Number(c) >= 2) {
      return { name: ROUTE_NAMES.CVE_INDEX, page: c, path: `/cve/page/${c}/` }
    }
    return notFound
  }

  if (segments.length === 5) {
    if (a === 'cve' && b === 'year' && /^\d{4}$/.test(c) && d === 'page' && PAGE_RE.test(e) && Number(e) >= 2) {
      return { name: ROUTE_NAMES.YEAR, year: c, page: e, path: `/cve/year/${c}/page/${e}/` }
    }
    if (a === 'cve' && b === 'severity' && SEVERITIES.includes(c) && d === 'page' && PAGE_RE.test(e) && Number(e) >= 2) {
      return { name: ROUTE_NAMES.SEVERITY, severity: c, page: e, path: `/cve/severity/${c}/page/${e}/` }
    }
  }

  return notFound
}

/** Serialize a route descriptor to its canonical app-relative path. */
export function routeToPath(route) {
  if (!route) return '/'
  const pageSuffix = route.page && String(route.page) !== '1' ? `page/${route.page}/` : ''
  switch (route.name) {
    case ROUTE_NAMES.HOME: return '/'
    case ROUTE_NAMES.CVE: return `/cve/${route.cveId}/`
    case ROUTE_NAMES.CVE_INDEX: return `/cve/${pageSuffix}`
    case ROUTE_NAMES.YEAR: return `/cve/year/${route.year}/${pageSuffix}`
    case ROUTE_NAMES.SEVERITY: return `/cve/severity/${route.severity}/${pageSuffix}`
    case ROUTE_NAMES.KEV: return '/kev/'
    case ROUTE_NAMES.BATCH: return '/batch/'
    case ROUTE_NAMES.COMPARE: return '/compare/'
    case ROUTE_NAMES.GUIDES: return '/guides/'
    case ROUTE_NAMES.GUIDE: return `/guides/${route.slug}/`
    case ROUTE_NAMES.ABOUT: return '/about/'
    case ROUTE_NAMES.METHODOLOGY: return '/methodology/'
    case ROUTE_NAMES.PRIVACY: return '/privacy/'
    case ROUTE_NAMES.DISCLAIMER: return '/disclaimer/'
    default: return route.path || '/'
  }
}

/** Convert a legacy hash URL (`#/cve/X`, `#/batch`) to its path, or null. */
export function legacyHashToPath(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '').replace(/\/+$/, '')
  if (!raw) return null
  const route = parseRoute(`/${raw}/`)
  if (route.name === ROUTE_NAMES.NOT_FOUND) return null
  return routeToPath(route)
}
