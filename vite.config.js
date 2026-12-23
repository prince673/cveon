import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import {
  buildHomeData,
  buildKevFile,
  buildHubData,
} from './scripts/seo/lib/data.mjs'

// Deployment base path is derived from SITE_URL so canonical URLs and asset
// URLs always agree: https://prince673.github.io/cveon → base '/cveon/',
// a custom domain or Vercel → base '/'.
function resolveSiteUrl() {
  const explicit = process.env.VITE_SITE_URL || process.env.SITE_URL
  if (explicit) return String(explicit).replace(/\/+$/, '')
  // On Vercel, derive the public URL automatically when SITE_URL is not set.
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  if (vercelHost) return `https://${String(vercelHost).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
  return 'https://prince673.github.io/cveon'
}
const SITE_URL = resolveSiteUrl()

// Make SITE_URL available to the client/SSR bundles under the VITE_ prefix
// even when only SITE_URL is set (e.g. SITE_URL=http://localhost:5173 npm run dev).
process.env.VITE_SITE_URL = process.env.VITE_SITE_URL || SITE_URL

function baseFromSiteUrl(siteUrl) {
  const pathname = siteUrl.replace(/^https?:\/\/[^/]+/i, '')
  const trimmed = pathname.replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}/` : '/'
}

/**
 * Dev-only middleware: serves the built-time snapshot data endpoints
 * (/data/home.json, /data/kev.json, /data/hub/*.json) so the client-side
 * fallback works under `vite dev` without running the full build.
 */
function seoDevDataPlugin() {
  return {
    name: 'cveon-seo-dev-data',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = (req.url || '').split('?')[0]
        let url = rawUrl
        const base = baseFromSiteUrl(SITE_URL)
        if (base !== '/' && url.startsWith(base)) url = '/' + url.slice(base.length)
        if (!url.startsWith('/data/') || !url.endsWith('.json')) return next()

        const snapshotPath = path.join(process.cwd(), '.cache', 'seo', 'snapshot.json')
        if (!fs.existsSync(snapshotPath)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          res.end('{}')
          return
        }
        try {
          const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'))
          let payload = null
          if (url === '/data/home.json') {
            payload = buildHomeData(snapshot)
          } else if (url === '/data/kev.json') {
            payload = buildKevFile(snapshot)
          } else if (url.startsWith('/data/hub/')) {
            const slug = url.slice('/data/hub/'.length).replace(/\.json$/, '')
            const pageMatch = slug.match(/^(.*)-p(\d+)$/)
            const baseSlug = pageMatch ? pageMatch[1] : slug
            const page = pageMatch ? pageMatch[2] : undefined
            let route = null
            if (baseSlug === 'all') route = { name: 'cve-index', path: '/cve/' }
            else if (/^year-\d{4}$/.test(baseSlug)) {
              const year = baseSlug.slice(5)
              route = { name: 'year', year, path: `/cve/year/${year}/` }
            } else if (/^severity-(critical|high|medium|low)$/.test(baseSlug)) {
              const severity = baseSlug.slice(9)
              route = { name: 'severity', severity, path: `/cve/severity/${severity}/` }
            }
            if (route) {
              if (page) {
                route.page = page
                route.path = `${route.path}page/${page}/`
              }
              payload = buildHubData(snapshot, route)
            }
          }
          if (!payload) {
            res.statusCode = 404
            res.end('{}')
            return
          }
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.render?.()
          res.end(JSON.stringify(payload))
        } catch (err) {
          next(err)
        }
      })
    },
  }
}

export default defineConfig({
  base: baseFromSiteUrl(SITE_URL),
  plugins: [react(), seoDevDataPlugin()],
  server: {
    host: true,
  },
})
