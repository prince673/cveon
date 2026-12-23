# CVEon SEO Roadmap — Per-Page, Data-Generated SEO

> **Status: implemented.** This is the original plan; for the current system see
> [README.md](./README.md) and the audit results in [verification.md](./verification.md).

Goal: rank CVEon in Google for vulnerability/CVE queries by giving **every page its own
crawlable URL, its own unique HTML content, and its own unique metadata**, generated from
data — never a single generic title/description shell.

---

## 1. Pre-implementation state (audit, Dec 2026)

| Area | Today | SEO impact |
| --- | --- | --- |
| Rendering | Client-side React SPA (`<div id="root"></div>` only) | Googlebot gets an empty shell on first fetch; rendering depends on JS |
| Routing | Hash routes (`#/cve/CVE-2021-44228`, `#/batch`, `#/kev`) | Hash fragments are not separate URLs to Google → effectively **one** indexable page |
| Head tags | One generic `<title>` + description in `index.html` | Duplicate metadata for every view; no canonical/OG/Twitter/JSON-LD |
| Crawl files | No `robots.txt`, no `sitemap.xml` | No discovery path, no crawl guidance |
| Data | Fetched in the browser from NVD/CIRCL/EPSS/KEV/GitHub at runtime | Not in HTML at crawl time; rate limits; NVD blocks/slows bots |
| Content assets | 4,956 Nuclei CVE records bundled; risk/guide engine | Strong raw material for unique programmatic pages |
| Hosting | GitHub Pages (static) + optional nginx Docker | Static-only: no server SSR at request time |
| Performance | Heavy WebGPU background, large lazy chunks, SW | LCP/INP/CLS risk once content pages exist |

**Verdict:** the site currently has ~1 indexable URL. Before ranking, it needs real
path-based URLs and pre-rendered HTML per page.

---

## 2. Architectural decision (pick before Phase 1)

**Recommended: Build-time static generation (SSG) + path routing, keep static hosting.**
- Fits the "stateless, no backend, no trackers" privacy model.
- Works on GitHub Pages (and nginx/Docker).
- Every indexable page is a real `dist/.../index.html` with content + unique tags, so
  crawlers see everything without JS.
- CI rebuilds on a schedule (daily/weekly) to refresh CVE data and continue marking pages
  as fresh.

**Not recommended now:** full runtime SSR (Next.js/edge). It adds a server or edge tier,
breaks the zero-backend model, and is unnecessary if pages are refreshed by CI.

**Decision needed:** static SSG on GitHub Pages (default) vs Cloudflare Pages/Vercel with
edge-injected meta (only if per-request live NVD data is a hard requirement).

**Decision needed:** custom domain (recommended, e.g. `cveon.dev`) vs `prince673.github.io/cveon/`.
Custom domain gives clean canonical URLs, DNS-level Search Console property, and stronger
brand signals. Either way, `vite.config.js` `base` must match the final URL root.

---

## 3. URL map and indexation policy

Replace hash routing with History API paths. Every indexable page gets one canonical URL.

| URL | Page type | Index? | Content source |
| --- | --- | --- | --- |
| `/` | Home / search + latest intel | index | Prerendered latest critical/KEV CVEs |
| `/cve/CVE-YYYY-NNNN/` | CVE detail page | index (quality-gated) | Build-time CVE snapshot + guide engine |
| `/kev/` | CISA KEV catalog | index | KEV snapshot |
| `/batch/` | Batch analysis tool | index | Prerendered explanatory content + app |
| `/compare/` | Compare tool | index | Prerendered explanatory content + app |
| `/cve/year/YYYY/` | Year hub (later) | index | Snapshot grouped by year |
| `/cve/severity/critical/` | Severity hub (later) | index | Snapshot grouped by CVSS |
| `/guides/<slug>/` | Editorial guides | index | Hand-written/edited |
| `/about/`, `/methodology/`, `/privacy/`, `/disclaimer/` | Trust pages | index | Static content |
| 404 / unknown CVE | Not found | **noindex** | Helpful links, no fake content |

**CVE page quality gate (anti-thin-content):** only generate an indexed page when the
snapshot has description + CVSS + at least one of (KEV, EPSS, CWE, products, nuclei
template). Otherwise generate a `noindex, follow` stub with links to related content.

**Legacy hash URLs:** add a tiny inline script in the shell that 301-equivalent redirects
`/#/cve/X` → `/cve/X/`, `/#/batch` → `/batch/`, etc. so old shared links keep working.

---

## 4. Per-page SEO — what gets generated for each page

Everything below is rendered **per page from data** at build time, with a runtime
head-manager updating the same tags during client-side navigation. A build-time check
must fail the build on duplicate titles, duplicate descriptions, or duplicate canonicals.

| Element | Rule |
| --- | --- |
| `<html lang>` | `en` |
| `<title>` | Unique, ≤ 60 chars, pattern-driven. CVE: `CVE-2021-44228 (Log4Shell) — CVSS 10.0, KEV, Fix & Detection \| CVEon` |
| `<meta name="description">` | Unique, 140–160 chars, built from the CVE description summary + CVSS/KEV/EPSS state + action phrase |
| `<link rel="canonical">` | Absolute self-referencing URL with trailing slash |
| `<meta name="robots">` | `index,follow,max-image-preview:large` or `noindex,follow` per quality gate |
| Open Graph | `og:type`, `og:title`, `og:description`, `og:url`, `og:image`, `og:site_name`, `og:locale` — per page |
| Twitter card | `summary_large_image`, per-page title/description/image |
| OG image | **Generated per CVE at build** (1200×630 PNG: CVE ID, severity colour, CVSS, KEV/EPSS badges). One image per page, not one generic banner |
| JSON-LD | Home: `WebSite` + `SearchAction`. All pages: `BreadcrumbList`. CVE: `TechArticle` (+ `FAQPage` only when the visible FAQ exists). KEV: `Dataset`/`CollectionPage`. Guides: `Article` with author/dates. Trust pages: `AboutPage`/`Organization` |
| Headings | One unique `<h1>`, logical `<h2>/<h3>`; CVE page H1 = `CVE-YYYY-NNNN — <product/name>` |
| Meta dates | `article:modified_time` + JSON-LD `dateModified` from snapshot date |
| Semantic HTML | `<header> <nav> <main> <article> <footer>`, real `<a href>` links (not JS-only buttons) |
| Hreflang | None for now (English only). Add only if translations ship |
| Feed / manifest | Keep manifest; consider RSS/JSON feed for latest critical CVEs (discovery + freshness) |

### CVE page unique content blocks (not boilerplate)

Generated from CVE-specific data so each page has real, differing content:

1. Summary + affected products/vendors + CWE class.
2. Severity panel: CVSS vector/score, EPSS percentile, CISA KEV status, our risk score with explanation.
3. Exploitation status: known exploited (KEV), public PoC evidence, Nuclei template availability & link.
4. Remediation guidance derived from CWE/vendor-advisory data (not the same paragraph for every CVE).
5. Detection/verification section (already in `guideEngine`, rendered statically for the page).
6. References/outbound citations (NVD, MITRE, vendor advisory, CISA, Nuclei).
7. Page-specific FAQ (e.g. "Is CVE-… exploited in the wild?", "What versions are affected?") — only when data backs each answer.

---

## 5. Build pipeline (how per-page SEO is generated)

```
scripts/seo/
  fetch-snapshot.mjs   # build-time data ingest → cached snapshot
  build-pages.mjs      # generate static HTML per route + inject head tags
  build-sitemaps.mjs   # sitemap index + per-year/static sitemaps + robots.txt
  build-og.mjs         # per-CVE OG images (SVG → PNG via resvg/sharp)
  validate.mjs         # fail build on duplicate/missing/overlong meta, broken canonicals
src/seo/
  metadata.js          # pure per-template title/description/schema builders (unit-tested)
  schema.js            # JSON-LD builders
  useSeo.js            # runtime head update on client navigation
```

**Data snapshot (no per-CVE API hammering):**
- NVD 2.0 bulk JSON feeds per year (preferred) — or NVD API with sleep/cache.
- CISA KEV bulk JSON (`known_exploited_vulnerabilities.json`).
- EPSS bulk CSV (`epss_scores-current.csv.gz`).
- Local Nuclei index (already 4,956 CVEs).
- Cache snapshot in CI cache; commit a slim JSON for the page build.
- Rebuild via scheduled GitHub Action (daily for EPSS/KEV/dateModified, weekly full).

**Static generation approach (phased):**
- Phase 1: generate head-tagged HTML from a shared shell (no full content yet) → fixes uniqueness of tags quickly.
- Phase 2: SSR the CVE/static views with `react-dom/server` (`renderToStaticMarkup`) into
  `dist/cve/.../index.html`; the existing SPA JS boots on top for interactivity.
- Phase 3: hubs, guides, OG images, sitemaps, redirects, validation.

**Client-side:** `parseRoute()` switches from `location.hash` to `location.pathname`;
nav uses `history.pushState`/`popstate`; `useSeo()` keeps title/meta/canonical/JSON-LD in
sync on navigation; unknown paths get `noindex` and the 404 shell. GitHub Pages
`404.html` copy of the shell handles unknown routes.

**Sitemaps:** `sitemap.xml` (index) → `sitemap-static.xml`, `sitemap-cve-YYYY.xml`
(only indexable pages), with `lastmod` from snapshot/data dates. `robots.txt` allows all
and points to the sitemap index.

**Crawl discovery:** prerendered internal links (header/footer, related CVEs by
CWE/vendor/year, latest/KEV lists on home) + XML sitemaps + optional IndexNow ping for
Bing/Yandex.

---

## 6. Performance / Core Web Vitals

Static HTML makes text LCP possible, but the current UI can hurt CWV:
- Defer or disable the WebGPU/WebGL background on content pages (or load after `requestIdleCallback`);
  it must not block LCP or steal main-thread time.
- The disclaimer modal must not shift layout or block content paint on first load.
- Keep initial JS small on CVE pages; lazy-load syntax highlighter/guide editor (already split).
- Service worker: never cache HTML navigations stale; network-first for HTML, cache-first only for hashed assets.
- Inline critical CSS or preload the main stylesheet; system fonts only (already no web fonts).
- Targets (mobile): LCP < 2.0 s, CLS < 0.05, INP < 200 ms; validate with Lighthouse + CrUX field data.

---

## 7. Content and ranking strategy

Head terms (`CVE-2021-44228`, "Log4Shell") are owned by NVD/MITRE/vendors/news. Win the
long tail where CVEon's data is genuinely better:
- Queries: `CVE-XXXX-YYYY affected products`, `... fix/patch`, `... exploit / PoC`,
  `... nuclei template`, `... CISA KEV`, `... CVSS / EPSS`, `... detection`.
- Differentiators to surface in content: explainable risk score, EPSS + KEV correlation,
  Nuclei detection verification, remediation steps, exploitability status.
- Authority hubs (10–20 editorial pages): "CVSS vs EPSS explained", "CISA KEV: what it
  means for remediation", "How to verify a CVE detection without exploiting", yearly
  "most exploited vulnerabilities" reports generated from the snapshot. These earn links.
- E-E-A-T/trust: robust About, Methodology (how risk/guide are computed), Sources &
  attribution (NVD/CISA/FIRST/ProjectDiscovery), Privacy, Disclaimer, contact, author bio.
- Content policy guardrail: avoid mass thin/templated pages (Google scaled-content-abuse
  policy). Quality gate + unique data blocks + `noindex` on stubs. Never copy NVD text
  verbatim as the whole page — summarize and add original analysis, cite the source.

---

## 8. Off-page / authority (realistic)

- GitHub repo README + release notes linking the site; open-source credibility.
- Security community launch/updates (r/netsec rules apply, infosec newsletters, Hacker News
  "Show HN", Product Hunt) — one-time spikes plus natural links.
- Publish a yearly data report or methodology piece that others cite.
- Keep social profile links consistent (Organization schema `sameAs`).
- Don't buy links or use PBNs — Google spam policies risk manual action.

---

## 9. Measurement

- Google Search Console (domain property if custom domain) — verify, submit sitemap index.
- Bing Webmaster Tools + IndexNow for new/changed URLs.
- Weekly review: indexed count by template, impressions/clicks/CTR, top queries,
  "Crawled – currently not indexed" and "Discovered – not indexed" reasons.
- Structured-data/enhancement reports (Breadcrumbs, Articles, FAQ).
- PageSpeed Insights/CrUX for each template (home, CVE, KEV).
- Optional: privacy-friendly aggregate analytics only if privacy model is relaxed (not required).

**Expectations:** indexing starts in 1–3 weeks after real URLs + sitemaps; meaningful
long-tail impressions in 1–3 months; competitive ranking 4–9 months depending on
authority. Programmatic CVE pages can index fast but ranking depends on unique value.

---

## 10. Phased roadmap

| Phase | Timeline | Deliverables | Exit criteria |
| --- | --- | --- | --- |
| **0. Foundations** | Week 1 | Custom domain decision + config; GSC/Bing verification; decide SSG vs edge; baseline Lighthouse + baseline indexing audit | Domain live, GSC verified, baseline recorded |
| **1. URL + head infrastructure** | Week 1–2 | Path routing (`/`, `/kev/`, `/batch/`, `/compare/`, `/cve/...`); `useSeo()` runtime manager; `metadata.js` with per-template rules; remove hash routing + hash redirects; 404 handling | Every route has unique title/description/canonical at runtime; tests for metadata formulas |
| **2. Static generation of pages** | Week 2–4 | Snapshot script (NVD bulk + KEV + EPSS + Nuclei); build-time prerender of home/KEV/tools + CVE pages for priority CVEs (KEV first, then all Nuclei-indexed with data); fallback `noindex` stubs; internal links | `dist/cve/.../index.html` contains real content + unique head tags; validation script fails on duplicates |
| **3. Discovery + structured data** | Week 4–5 | `robots.txt`, sitemap index + per-year sitemaps with real lastmod; JSON-LD (WebSite, BreadcrumbList, TechArticle, FAQPage); per-CVE OG images; header/footer real anchors; related-CVE links | Sitemap submitted; GSC sees pages; structured data passes Rich Results/validator checks |
| **4. Performance + content expansion** | Week 5–8 | CWV fixes (defer background, modal non-blocking, SW HTML policy); editorial guides + trust pages (about/methodology/sources/privacy); hub pages (year/severity/vendor) as quality allows; scheduled CI rebuild (daily EPSS/KEV, weekly full) | CWV green on key templates; 15+ guide/hub pages indexed; weekly rebuild green |
| **5. Authority + iterate** | Month 3–6+ | Data reports, community launches, link outreach; GSC-driven iteration (expand pages with impressions, improve CTR titles, prune noindexed stubs); monitor index coverage and rankings | Sustained growth in indexed pages, impressions, and organic clicks; fix "crawled not indexed" backlog |

---

## 11. Risks and guardrails

- **Thin/duplicate programmatic pages** → quality gate + `noindex,follow` for stubs + unique data blocks; never one generic paragraph.
- **Build-time API limits** → use bulk feeds (NVD feeds, KEV JSON, EPSS CSV) and CI caching, not per-CVE live calls.
- **GitHub Pages limits** (~1 GB site, 10 min builds, ~100 GB/month soft bandwidth; 5,000 HTML pages ≈ 150–300 MB) → compress/trim snapshot, generate OG images only for indexable pages, watch build time; move to Cloudflare Pages if limits hit.
- **Stale data** → scheduled rebuilds; `dateModified` reflects refresh; EPSS/KEV updates daily.
- **Service worker/shell caching** → HTML network-first or no-cache; hashed assets immutable.
- **Legal/content policy** → keep authorized-use framing and disclaimers on every CVE page; avoid step-by-step weaponization language; present verification/defense framing.
- **Attribution** → cite NVD, CISA, FIRST EPSS, MITRE, ProjectDiscovery; respect feed terms.

---

## 12. Open decisions before implementation

1. **Hosting:** static SSG on GitHub Pages (recommended) vs Cloudflare/Vercel edge SSR.
2. **Domain:** custom domain (recommended) or `prince673.github.io/cveon/`.
3. **Initial page scope:** KEV CVEs first (~1.4k), then all Nuclei-indexed with rich data (~5k), then expand by GSC demand — confirm.
4. **Lag/language:** English only for now?
