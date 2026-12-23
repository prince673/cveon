# CVEon

CVEon is an anonymous, client-side vulnerability intelligence platform for security engineers and researchers. It runs entirely in your browser, aggregates CVE telemetry from public sources, computes explainable risk scores, and provides structured testing guides for authorized vulnerability assessment.

## Privacy Model — Nothing Is Stored, Ever

CVEon is intentionally serverless and stateless. There is **no backend, no database, no cache, and no account system**:

- **No storage on your side of the network**: the operator runs a static file server only. There is no server component that could record who searched for what. Every lookup executes in *your* browser and talks directly to the public feeds.
- **No storage in your browser**: no cookies, no tracking IDs, no profiles. The only things ever written are a single `sessionStorage` flag (your disclaimer acknowledgement, erased when you close the tab) and one `localStorage` entry holding the opaque command hashes of the guide commands you starred — never the command text, target values, or any identifier.
- **No third-party trackers**: no analytics, no ad networks, no CDN fonts. The page loads only its own bundle and calls the five public intelligence APIs listed below.
- **Anonymity at the data source**: no API keys are used anywhere. Public feed rate limits are respected client-side by retrying with exponential backoff (honouring `Retry-After`) and by throttling batch lookups to a bounded concurrency pool.
- **Everything volatile**: search results, batches, and in-memory caches live only in RAM and vanish on reload.

Data sources queried by the browser, with no credentials:

| Source | Use |
| --- | --- |
| NIST NVD (API 2.0) | Primary CVE metadata + CVSS 4.0/3.1/3.0/2.0 |
| CIRCL CVE API | Fallback CVE metadata |
| FIRST EPSS | Exploit Prediction Scoring System |
| CISA KEV | Known Exploited Vulnerabilities |
| GitHub Search | Public exploit repositories |

Detection template metadata is bundled at build time from the public
[ProjectDiscovery Nuclei templates](https://github.com/projectdiscovery/nuclei-templates)
catalog (4,956 CVEs). It is shipped as static JSON, so no extra network request
is made at runtime.

## What It Does

- **CVE Telemetry & Enrichment**: vulnerability data across NVD, CIRCL, CISA KEV, and FIRST EPSS.
- **Explainable Risk Scoring**: real-world risk based on CVSS scores, active exploitation indicators, and EPSS percentiles.
- **Exploitation & Verification Guides**: structured testing steps and payload concepts for authorized remediation and security verification.
- **Star the commands that worked**: every command block has a star. Click it to record that the command is correct for this guide. Votes are kept in your browser only (no backend, never transmitted), so they are your own marks rather than cross-visitor totals.
- **Detection verification**: Detection steps are checked statically (quoting, safety, product/CVE identity, expected signal) and against the 4,956 known ProjectDiscovery Nuclei CVE templates. When a template exists, the guide adds a CVE-specific `nuclei -id CVE-…` step and labels it **Template**; steps without one are labelled **Static** or **Class-level**. Nothing is executed — see `docs/detection-verification.md`.
- **Batch Analysis & Compare**: paced, retry-capable analysis of CVE lists and side-by-side comparison.
- **Static, shareable URLs**: real paths (`/cve/CVE-2021-44228/`, `/kev/`, `/batch/`, `/compare/`, `/guides/…`) are pre-rendered for SEO and reload-safe; legacy `#/…` links redirect automatically.
- **Per-page SEO**: 6,425 static pages with unique titles, descriptions, canonicals, JSON-LD, Open Graph cards and sitemaps — see [`docs/seo/README.md`](docs/seo/README.md).

## Quick Start

### Local Development
```bash
npm install
npm run dev
```
Runs the dashboard at `http://localhost:5173/cveon/` (the base path follows `SITE_URL`; set `SITE_URL=http://localhost:5173 npm run dev` for the root).

### Docker (static serving only)
```bash
docker compose up -d --build
```
Runs a single nginx container serving the built bundle at `http://localhost:80`. That is the entire stack — there are no other services.

### Continuous Deployment
`.github/workflows/deploy.yml` builds the pre-rendered site and publishes it to GitHub Pages on `main`, and runs daily to refresh the CVE snapshot. It validates the generated SEO before deploying.

**Vercel:** `vercel.json` sets the build command (`npm run build`) and output (`dist`). The public URL is auto-detected from Vercel's environment (`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`), so assets use base `/` and canonicals/sitemaps point at the Vercel domain. Set `SITE_URL=https://your-domain` to override (e.g. a custom domain).

## Project Structure

```
src/
  App.jsx, main.jsx, entry-server.jsx   App shell, hydration, SSR entry
  components/                            Interactive UI components
    seo/                                 SeoContent, HomeSeo, Breadcrumbs, ToolInfo
  pages/                                 Route views (hubs, guides, static pages, 404)
  seo/                                   Shared SEO modules (routes, metadata, schema, …)
  data/                                  CVE/guide data + content/ editorial pages
  services/, utils/                      API layer and utilities
scripts/
  seo/                                   Static SEO build, snapshot, OG, sitemaps, validation
  build-nuclei-index.mjs, check-detections.mjs
public/                                  Static assets (favicon, logo, manifest, service worker)
docs/
  seo/README.md                          SEO architecture, pipeline, page map
  seo/roadmap.md                         SEO roadmap
  seo/verification.md                    Verification report & check commands
  detection-verification.md              Detection verification notes
test/                                    Vitest suites (incl. seo.test.js)
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Pre-rendered production site with per-page SEO (`dist/`) |
| `npm run build:client` | Client bundle only |
| `npm run data:seo` | Refresh the build-time CVE snapshot (NVD/KEV/EPSS) |
| `npm run seo:validate` | Validate generated SEO in `dist/` |
| `npm run preview` | Serve the production bundle locally |
| `npm run lint` | ESLint |
| `npm test` | Vitest suite |
| `npm run check:detections` | Validate the Nuclei template index and detection-step safety |
| `npm run data:nuclei` | Refresh the Nuclei CVE template index from GitHub |

## Disclaimer

This tool is intended strictly for authorized security research, vulnerability assessment, and educational defense. Unauthorized testing against systems without permission is illegal.
