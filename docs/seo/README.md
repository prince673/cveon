# CVEon SEO system

Per-page, data-generated static SEO for every route on CVEon. Each page is
rendered at build time to its own HTML file with unique `<title>`, meta
description, canonical, Open Graph/Twitter tags, JSON-LD and a generated OG
image. The interactive app hydrates on top with embedded per-page state.

See also:
- [roadmap.md](./roadmap.md) — original plan and phasing
- [verification.md](./verification.md) — final audit results and check commands

## Pages generated (6,425 + 404)

| Route | Count | Notes |
| --- | --- | --- |
| `/` | 1 | Home + prerendered latest/KEV/guide links |
| `/cve/CVE-YYYY-NNNN/` | 6,231 | One per snapshot CVE (NVD + KEV + Nuclei targets) |
| `/cve/`, `/cve/page/N/` | 52 | Whole directory, 120 CVEs/page, ranked by risk |
| `/cve/year/YYYY/`, `/cve/year/YYYY/page/N/` | 68 | Complete year listings (no orphans) |
| `/cve/severity/<level>/`, `/cve/severity/<level>/page/N/` | 55 | critical / high / medium / low |
| `/kev/` | 1 | CISA KEV catalog (50 entries prerendered, full data lazy-loaded) |
| `/batch/`, `/compare/` | 2 | Tool + explanatory content + FAQ JSON-LD |
| `/guides/`, `/guides/<slug>/` | 1 + 10 | Editorial guides |
| `/about/`, `/methodology/`, `/privacy/`, `/disclaimer/` | 4 | Trust / E-E-A-T pages |
| `404.html` | 1 | `noindex,follow`, no canonical |

Plus: `sitemap.xml` index → `sitemap-static.xml` + 26 `sitemap-cve-YYYY.xml`
(6,425 URLs), `robots.txt`, `data/*.json` (client fallback + dev server),
`og/**/*.png` (one per route), `logo.png`.

## Architecture

```
src/
  seo/                       Shared, pure SEO modules (SSR + browser + Node scripts)
    config.js                SITE_URL, base path, BUILD_YEAR, withBase(), siteUrl()
    routes.js                Route table + parse/serialize, hub pagination paths
    quality.js               Indexability gate (description + signal count)
    content.js               CVE display names, affected grouping, FAQ builder
    metadata.js              Per-page title/description/canonical/OG/robots builder
    schema.js                JSON-LD builders (WebSite, TechArticle, FAQ, Dataset, …)
    head.js                  SSR <head> string renderer + JSON script escaping
    useSeo.js                Browser head manager (runtime lookups, dev/404 shell)
  data/
    content/                 Editorial content: guides.js, sitePages.js, toolContent.js
    nuclei/                  Bundled Nuclei CVE template index (4,956 CVEs)
    guideTemplates.js …      Exploitation-guide catalog + MITRE data (existing)
  components/
    seo/                     SeoContent, HomeSeo, Breadcrumbs, ToolInfo
    …                        Interactive app components (unchanged core)
  pages/                     Route views: HubView, GuidesIndexView, GuideArticleView,
                             StaticPageView, NotFoundView
  entry-server.jsx           Build-time SSR render (renderToPipeableStream)
  main.jsx                   Hydration / client bootstrap
  App.jsx                    Route dispatch, live fallback, metadata wiring
scripts/seo/
  build.mjs                  Full build orchestrator (documented steps below)
  fetch-snapshot.mjs         Manual snapshot refresh (npm run data:seo)
  validate.mjs               Post-build validator (npm run seo:validate)
  lib/
    snapshot.mjs             NVD feeds + KEV + EPSS + Nuclei → .cache/seo/snapshot.json
    data.mjs                 Paginated hubs, home/KEV data files, shared selectors
    og.mjs                   SVG → palette PNG OG cards (content-hash cached)
    sitemap.mjs              Sitemaps, robots.txt
public/
  logo.png, favicon.svg, manifest.webmanifest, sw.js (cache v2)
docs/seo/                    This documentation
```

## Build pipeline (`npm run build`)

1. **Snapshot** — `lib/snapshot.mjs` downloads/caches public bulk data under
   `.cache/seo/raw/` (NVD annual `.json.gz` feeds, CISA KEV JSON, FIRST EPSS CSV)
   and streams NVD with `stream-json`, keeping the target set (Nuclei index +
   KEV). Normalizes, computes risk, applies the quality gate, records coverage
   stats and fails if coverage drops below threshold (override:
   `SEO_ALLOW_DEGRADED=1`).
2. **Client build** — Vite builds `dist/` (base path derived from `SITE_URL`).
3. **SSR build** — Vite builds `src/entry-server.jsx` into `dist-ssr/`
   (`noExternal: true`); removed again after rendering.
4. **Render** — every route is rendered to static HTML: `<head>` tags injected at
   `<!--seo-head-->`, app markup at `<!--seo-html-->`, embedded state at
   `<!--seo-state-->`. The interactive exploitation guide is intentionally
   client-built from the embedded CVE data (keeps HTML lean); its detection and
   remediation text is already in the static `SeoContent` article.
5. **Assets** — per-page OG PNGs (cached by SVG hash), `data/*.json`, sitemaps,
   `robots.txt`, `404.html`.
6. **Validation** — duplicate titles/descriptions/canonicals, missing
   H1/JSON-LD/canonical, length limits; fails the build on errors.

`npm run seo:validate` re-checks `dist/`: unique metadata, decoded length limits,
JSON-LD parse + `ItemList` counts, OG files exist, **0 broken internal links**,
**0 orphan indexable pages**, sitemap coverage vs indexable canonicals, robots.txt.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `https://prince673.github.io/cveon` | Absolute origin + base path for canonical URLs, sitemaps, OG URLs and Vite `base`. On Vercel it is auto-detected from `VERCEL_PROJECT_PRODUCTION_URL`/`VERCEL_URL` (base `/`); GitHub Actions sets it from `configure-pages` |
| `SEO_REFRESH` | – | `1` = rebuild snapshot from cached raw feeds and rebuild |
| `SEO_FORCE_RAW` | – | With `npm run data:seo`: force re-download raw feeds |
| `SEO_ALLOW_DEGRADED` | – | `1` = allow a snapshot that fails coverage thresholds |
| `SEO_SSR_DEBUG` | – | Log recoverable SSR render errors |

CI (`.github/workflows/deploy.yml`) derives `SITE_URL` from
`actions/configure-pages`, caches raw feeds (weekly), OG images (weekly) and the
snapshot (daily), boots daily via cron, builds and runs `seo:validate`.

## Client loading behaviour

- Pre-rendered pages embed `#__cveon-state__` and hydrate; no data request.
- Only the exploitation guide + `guideEngine` chunks load after hydration on CVE
  pages (~62 KB gz) inside a local Suspense boundary.
- `/kev/` pre-renders 50 rows; the full catalog (`data/kev.json`, ~143 KB gz) is
  fetched only when the visitor filters or asks for more rows.
- Unknown/non-snapshot CVE paths fall back to `404.html` (HTTP 404, `noindex`);
  the shell boots and performs a live lookup, with error metadata on failure.
- Legacy hash routes (`#/cve/…`, `#/batch`, …) redirect to real paths via an
  inline script in `index.html`.

## Adding content

- **New guide**: add an entry to `src/data/content/guides.js` (slug, title,
  description, updated, sections, faqs, related). It automatically gets a page,
  metadata, Article + FAQPage JSON-LD, OG image, sitemap entry and internal links.
- **New static/trust page**: add to `src/data/content/sitePages.js` and register
  the route in `src/seo/routes.js` + `STATIC_PAGE_ROUTES` (and the render switch
  in `App.jsx`/`metadata.js` as needed).
- **Snapshot refresh cadence**: run `npm run data:seo` locally, or rely on the
  daily scheduled workflow; `npm run data:seo` with `SEO_FORCE_RAW=1` re-downloads
  all raw feeds.
