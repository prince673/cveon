/**
 * Site-wide SEO configuration.
 *
 * SITE_URL is baked at build time (VITE_SITE_URL) so canonical URLs are
 * absolute in the static HTML, in the JSON-LD and in the sitemaps. It may
 * include a subpath (GitHub Pages project sites), e.g.
 *   https://prince673.github.io/cveon
 * Every internal route path in the app is written without that subpath
 * (`/cve/.../`); withBase() adds it, siteUrl() turns it into an absolute URL.
 */

const viteEnv =
  (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {}
const nodeEnv =
  (typeof globalThis !== 'undefined' && globalThis.process && globalThis.process.env)
    ? globalThis.process.env
    : {}

export const SITE_NAME = 'CVEon'
export const SITE_URL = String(
  viteEnv.VITE_SITE_URL || nodeEnv.VITE_SITE_URL || 'https://prince673.github.io/cveon'
).replace(/\/+$/, '')

/** Normalized base path with leading and trailing slash: '/' or '/cveon/'. */
export const BASE_PATH = (() => {
  const pathname = SITE_URL.replace(/^https?:\/\/[^/]+/i, '')
  const trimmed = pathname.replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
})()

/** Vite's BASE_URL in the browser bundle; BASE_PATH elsewhere. */
export const BASE_URL = (() => {
  const raw = viteEnv.BASE_URL || BASE_PATH
  if (raw === '/' || raw === './') return '/'
  return `/${String(raw).replace(/^\/+|\/+$/g, '')}/`
})()

/** Add the deployment base path to an app-relative path. */
export function withBase(path = '/') {
  const clean = String(path || '/')
  if (!clean.startsWith('/')) return withBase(`/${clean}`)
  if (BASE_URL === '/') return clean
  return BASE_URL + clean.replace(/^\/+/, '')
}

/** Absolute URL for an app-relative path. */
export function siteUrl(path = '/') {
  const clean = String(path || '/')
  const normalized = clean.startsWith('/') ? clean : `/${clean}`
  return `${SITE_URL}${normalized}`
}

export const BUILD_YEAR = Number(
  viteEnv.VITE_BUILD_YEAR || nodeEnv.VITE_BUILD_YEAR || new Date().getUTCFullYear()
)

