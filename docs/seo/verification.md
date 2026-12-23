# SEO verification report

Last verified after the final build (6,425 generated pages + `404.html`).

## How to re-run

```bash
npm run lint
npm test
npm run check:detections
npm run build          # snapshot (cached) + client/SSR build + all pages + OG + sitemaps
npm run seo:validate   # independent checks over dist/
```

## Results

| Check | Result |
| --- | --- |
| Pages generated | 6,425 + `404.html`; **6,425 indexable**, 0 noindex (`404.html` is `noindex,follow`, no canonical) |
| HTML files validated | 6,426 |
| Unique titles / descriptions / canonicals | 6,425 / 6,425 / 6,425 (0 duplicates) |
| Decoded title lengths | 33–60 chars |
| Decoded description lengths | 101–158 chars; 0 CVE descriptions ending in `…`; 0 multi-ellipsis |
| `<h1>` per page | exactly 1 on every page |
| JSON-LD | 0 parse errors, 0 `undefined`; `ItemList.numberOfItems` matches listed items everywhere |
| JSON-LD types | TechArticle 6,231 · FAQPage 6,243 · BreadcrumbList 6,424 · CollectionPage 176 · Article 10 · WebApplication 2 · Organization 2 · WebPage 3 · Dataset 1 · WebSite 1 · AboutPage 1 |
| Internal links | 0 broken of ~180k `<a href>` links |
| Orphans | 0 indexable pages without an inbound internal link |
| Sitemaps | 27 files, valid XML, 6,425 URLs = exactly the indexable canonical set |
| robots.txt | `Allow: /`, `Disallow: /data/`, sitemap index |
| OG images | 6,425 files, all 1200×630 PNG, avg ~15 KB; every referenced image exists |
| Page weight | CVE median ~58 KB raw / ~15 KB gzip; hubs 158–176 KB raw / 17–19 KB gzip |
| dist size | ~489 MB (under 1 GB GitHub Pages limit) |
| Snapshot coverage | targets 1.000 · CVSS 1.000 · description 1.000 · KEV 1.000 (6,231 records) |
| Build validation | 0 errors, 0 warnings (~83 s warm; snapshot refresh ~3 min) |
| Unit tests | 173/173 pass (`test/seo.test.js` covers routes/pagination, metadata, descriptions, UTC dates, quality gate, JSON escaping) |
| Lint / detection check | clean / `4,956 Nuclei templates, 301 guide commands, 0 hard failures` |

## Browser checks performed

- CVE page hydration: 0 console errors/warnings, 1 `<h1>`, 3 JSON-LD blocks
  (TechArticle + FAQPage + BreadcrumbList), visible breadcrumbs, interactive
  guide loads after hydration.
- Hub pagination: `/cve/year/2026/` page 1 → page 2 (120 rows, prev/next,
  unique titles/descriptions), `/cve/severity/critical/page/3/` of 20.
- KEV page: no `data/kev.json` request on load; typing a filter lazily fetches
  the full catalog and finds entries; count shows 1,863.
- Batch/Compare: explanatory content + FAQ JSON-LD + visible breadcrumbs.
- 404 fallback (emulated GitHub Pages server): unknown path → HTTP 404
  `Page Not Found | CVEon` (`noindex,follow`, no canonical); unknown CVE → 404
  shell boots, live lookup fails gracefully with
  `CVE-… — CVE not found or unavailable | CVEon` (`noindex,follow`).
- Legacy hash URLs (`#/cve/…`) redirect to real paths.

## Not covered by local verification

- Real GitHub Actions run and GitHub Pages/CDN behaviour (301 trailing-slash
  redirects, cache headers), custom-domain builds, Docker image build.
- Google Search Console indexing/rich results, CrUX/Core Web Vitals field data.
- Live third-party feed availability (NVD/CIRCL/GitHub can rate-limit the
  interactive features; static pages are unaffected).

## Known limits / next steps

- FAQ rich results are restricted by Google to authoritative government/health
  sites (FAQPage schema remains valid but is unlikely to render as a rich result).
- E-E-A-T trust is Organization-level; add named authors/reviewers if desired.
- `dist` is ~489 MB; keep an eye on the 1 GB GitHub Pages limit as new CVE years
  are added (pagination/OG pruning are the first levers).
- 18 low-depth pages (older year hubs, two page-2 hubs, one guide) currently have
  a single inbound link from the home page or a parent hub — they are linked, not
  orphaned; add year prev/next navigation if deeper linking is wanted.
