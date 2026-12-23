/**
 * Per-page metadata builder — the single source of truth for <title>, meta
 * description, canonical, robots, Open Graph/Twitter fields and JSON-LD.
 * Used by the static SSR build and by the browser head manager, so a page has
 * the same unique metadata whether it was pre-rendered or navigated to live.
 *
 * Every title and description is derived from the page's own data. A build
 * validation step fails if two pages end up with the same title, description
 * or canonical.
 */

import { SITE_NAME, siteUrl } from './config.js'
import { ROUTE_NAMES, normalizePath } from './routes.js'
import { GUIDES, getGuide } from '../data/content/guides.js'
import { SITE_PAGES } from '../data/content/sitePages.js'
import { TOOL_CONTENT } from '../data/content/toolContent.js'
import {
  buildCveFaq,
  cveDisplayName,
  productLabel,
} from './content.js'
import {
  articleLd,
  breadcrumbLd,
  collectionPageLd,
  datasetLd,
  faqPageLd,
  organizationLd,
  techArticleLd,
  webApplicationLd,
  webPageLd,
  websiteLd,
} from './schema.js'

const ROBOTS_INDEX = 'index, follow, max-image-preview:large, max-snippet:-1'
const ROBOTS_NOINDEX = 'noindex, follow'

const SEVERITY_META = {
  critical: {
    label: 'Critical',
    range: 'CVSS 9.0+',
    title: 'Critical CVEs — CVSS 9.0+ Vulnerability Index | CVEon',
    description: 'Browse critical-severity CVEs (CVSS 9.0 and above) with EPSS probability, CISA KEV status, affected products, detection steps and remediation guidance.',
  },
  high: {
    label: 'High-Severity',
    range: 'CVSS 7.0–8.9',
    title: 'High-Severity CVEs — CVSS 7.0–8.9 Index | CVEon',
    description: 'Browse high-severity CVEs (CVSS 7.0–8.9) with EPSS probability, CISA KEV status, affected products, detection steps and remediation guidance.',
  },
  medium: {
    label: 'Medium-Severity',
    range: 'CVSS 4.0–6.9',
    title: 'Medium-Severity CVEs — CVSS 4.0–6.9 Index | CVEon',
    description: 'Browse medium-severity CVEs (CVSS 4.0–6.9) with EPSS probability, CISA KEV status, affected products, detection steps and remediation guidance.',
  },
  low: {
    label: 'Low-Severity',
    range: 'CVSS 0.1–3.9',
    title: 'Low-Severity CVEs — CVSS 0.1–3.9 Index | CVEon',
    description: 'Browse low-severity CVEs (CVSS 0.1–3.9) with EPSS probability, CISA KEV status, affected products, detection steps and remediation guidance.',
  },
}

/** Truncate at a word boundary, adding a single ellipsis when cut. */
export function clampText(text, max) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const slice = clean.slice(0, Math.max(1, max - 1))
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > Math.floor(max * 0.45) ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[\s,.;:—-]+$/, '')}…`
}

export function clampTitle(text, max = 60) {
  return clampText(text, max)
}

function firstSentence(text, max = 400) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const match = clean.match(/^(.{20,}?[.!?])(?=\s|$)/)
  return clampText(match ? match[1] : clean, max)
}

function formatPct(value) {
  const n = Number(value)
  return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : null
}

/** Deterministic OG image path per route (unique for paginated hubs). */
export function ogImagePath(route) {
  const p = route.page ? `-p${route.page}` : ''
  switch (route.name) {
    case ROUTE_NAMES.HOME: return '/og/page/home.png'
    case ROUTE_NAMES.CVE: return `/og/cve/${route.cveId}.png`
    case ROUTE_NAMES.CVE_INDEX: return `/og/page/cve-directory${p}.png`
    case ROUTE_NAMES.YEAR: return `/og/page/year-${route.year}${p}.png`
    case ROUTE_NAMES.SEVERITY: return `/og/page/severity-${route.severity}${p}.png`
    case ROUTE_NAMES.KEV: return '/og/page/kev.png'
    case ROUTE_NAMES.BATCH: return '/og/page/batch.png'
    case ROUTE_NAMES.COMPARE: return '/og/page/compare.png'
    case ROUTE_NAMES.GUIDES: return '/og/page/guides.png'
    case ROUTE_NAMES.GUIDE: return `/og/guides/${route.slug}.png`
    case ROUTE_NAMES.ABOUT: return '/og/page/about.png'
    case ROUTE_NAMES.METHODOLOGY: return '/og/page/methodology.png'
    case ROUTE_NAMES.PRIVACY: return '/og/page/privacy.png'
    case ROUTE_NAMES.DISCLAIMER: return '/og/page/disclaimer.png'
    default: return '/og/page/home.png'
  }
}

export function cveTitle(cve) {
  const id = cve.cve_id
  const score = typeof cve.best_cvss?.score === 'number' && !Number.isNaN(cve.best_cvss.score)
    ? cve.best_cvss.score.toFixed(1)
    : null
  const candidates = []
  if (score && cve.kev) {
    candidates.push(`${id} — CVSS ${score}, CISA KEV, Fix & Detection | ${SITE_NAME}`)
    candidates.push(`${id} — CVSS ${score}, CISA KEV, Fix Guide | ${SITE_NAME}`)
    candidates.push(`${id} — CVSS ${score}, CISA KEV | ${SITE_NAME}`)
  }
  if (score) {
    candidates.push(`${id} — CVSS ${score}, Fix & Detection | ${SITE_NAME}`)
    candidates.push(`${id} — CVSS ${score} Vulnerability Report | ${SITE_NAME}`)
  }
  if (cve.kev) candidates.push(`${id} — CISA KEV, Fix & Detection | ${SITE_NAME}`)
  candidates.push(`${id} — Vulnerability Report | ${SITE_NAME}`)
  for (const title of candidates) {
    if (title.length <= 60) return title
  }
  return clampTitle(candidates[0], 60)
}

/**
 * Build a clean, <=158-char meta description: the complete CVE status facts
 * are always kept; only the description sentence is truncated (once, at a
 * word boundary) and names are never chopped mid-phrase.
 */
export function cveDescription(cve) {
  const id = cve.cve_id
  const facts = []
  if (typeof cve.best_cvss?.score === 'number') facts.push(`CVSS ${cve.best_cvss.score.toFixed(1)}`)
  if (cve.kev) facts.push('CISA KEV')
  const epss = formatPct(cve.epss?.score)
  if (epss) facts.push(`EPSS ${epss}`)
  const factBlock = facts.length ? ` ${facts.join(', ')}.` : ''
  const tail = ' Affected versions, fix & detection.'

  const fullName = cveDisplayName(cve)
  let leadName = ''
  if (fullName && fullName !== 'Vulnerability' && !fullName.toUpperCase().startsWith(id)) {
    const cleanName = fullName.replace(/\s+/g, ' ').trim()
    if (cleanName.length <= 42) {
      leadName = cleanName
    } else {
      // Prefer the KEV vendor/product pair (e.g. "Apache Log4j2") over the
      // first NVD CPE product, which can be an unrelated downstream vendor.
      const kevPair = [cve.kev?.vendor, cve.kev?.product].filter(Boolean).join(' ').trim()
      if (kevPair.length >= 3 && kevPair.length <= 42) {
        leadName = kevPair
      } else {
        const product = productLabel(cve.products?.[0] || '')
        if (product && product.length >= 3 && product.length <= 42) leadName = product
      }
    }
  }
  const lead = leadName ? `${id} — ${leadName}: ` : `${id}: `
  // Normalize ellipses already present in the source text so our own single
  // truncation ellipsis is the only one in the final description.
  const cleanedDescription = String(cve.description || '')
    .replace(/…/g, ' ')
    .replace(/\.{3,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const sentence = firstSentence(cleanedDescription, 400) || 'vulnerability analysis'

  // Reserve one extra character for the sentence-ending period.
  let includeTail = true
  let budget = 158 - lead.length - factBlock.length - tail.length - 1
  if (budget < 45) {
    includeTail = false
    budget = 158 - lead.length - factBlock.length - 1
  }
  if (budget < 30) budget = Math.max(20, 158 - lead.length - 1)
  const body = clampText(sentence, budget)
  const bodyWithPunct = /[.!?…]$/.test(body) ? body : `${body}.`
  let out = `${lead}${bodyWithPunct}${factBlock}${includeTail ? tail : ''}`
  if (out.length > 158 && includeTail) {
    out = `${lead}${bodyWithPunct}${factBlock}`
  }
  if (out.length > 158) out = clampText(`${lead}${bodyWithPunct}${factBlock}`, 158)
  return out
}

export function cveImageAlt(cve) {
  const parts = [cve.cve_id, cveDisplayName(cve)]
  if (typeof cve.best_cvss?.score === 'number') parts.push(`CVSS ${cve.best_cvss.score.toFixed(1)}`)
  if (cve.kev) parts.push('CISA KEV')
  return clampText(parts.filter(Boolean).join(' — '), 120)
}

function buildBreadcrumbs(route, state) {
  const home = { name: 'Home', path: '/' }
  switch (route.name) {
    case ROUTE_NAMES.HOME:
      return []
    case ROUTE_NAMES.CVE:
      return [home, { name: 'CVE Directory', path: '/cve/' }, { name: route.cveId, path: route.path }]
    case ROUTE_NAMES.CVE_INDEX:
      return [home, { name: 'CVE Directory', path: '/cve/' }]
    case ROUTE_NAMES.YEAR:
      return [
        home,
        { name: 'CVE Directory', path: '/cve/' },
        { name: state?.hub?.title || `CVEs Published in ${route.year}`, path: `/cve/year/${route.year}/` },
      ]
    case ROUTE_NAMES.SEVERITY: {
      const meta = SEVERITY_META[route.severity] || { label: route.severity }
      return [
        home,
        { name: 'CVE Directory', path: '/cve/' },
        { name: state?.hub?.title || `${meta.label} CVEs`, path: `/cve/severity/${route.severity}/` },
      ]
    }
    case ROUTE_NAMES.KEV:
      return [home, { name: 'CISA KEV Catalog', path: '/kev/' }]
    case ROUTE_NAMES.BATCH:
      return [home, { name: 'Batch Analysis', path: '/batch/' }]
    case ROUTE_NAMES.COMPARE:
      return [home, { name: 'Compare CVEs', path: '/compare/' }]
    case ROUTE_NAMES.GUIDES:
      return [home, { name: 'Guides', path: '/guides/' }]
    case ROUTE_NAMES.GUIDE: {
      const guide = getGuide(route.slug)
      return [home, { name: 'Guides', path: '/guides/' }, { name: guide?.title || route.slug, path: route.path }]
    }
    default: {
      const page = SITE_PAGES[route.name]
      if (page) return [home, { name: page.title, path: route.path }]
      return []
    }
  }
}

function hubPageInfo(route, state) {
  const page = Number(route.page || state?.hub?.page || 1)
  const totalPages = Math.max(1, Number(state?.hub?.totalPages || 1))
  const total = state?.hub?.total
  return { page, totalPages, total }
}

function withPageSuffix(text, page, totalPages, max) {
  if (page <= 1) return clampText(text, max)
  const suffix = ` Page ${page} of ${totalPages}.`
  const room = Math.max(20, max - suffix.length)
  const base = clampText(text, room).replace(/[\s.,;:—-]+$/, '')
  return `${base}${suffix}`
}

/** Build the full metadata object for a route + page state. */
export function buildMetadata(route, state) {
  const r = route && route.path ? route : { name: ROUTE_NAMES.NOT_FOUND, path: normalizePath(route?.path || '/') }
  const canonicalPath = r.name === ROUTE_NAMES.NOT_FOUND ? '' : r.path
  const canonical = canonicalPath ? siteUrl(canonicalPath) : ''
  const imagePath = ogImagePath(r)
  const base = {
    type: 'website',
    robots: ROBOTS_INDEX,
    canonical,
    image: siteUrl(imagePath),
    imageWidth: 1200,
    imageHeight: 630,
    imageAlt: SITE_NAME,
    jsonLd: [],
    breadcrumbs: buildBreadcrumbs(r, state),
  }

  const withCommonLd = extra => {
    const lds = [...(extra || [])]
    if (base.breadcrumbs.length) lds.push(breadcrumbLd(base.breadcrumbs))
    return lds
  }

  switch (r.name) {
    case ROUTE_NAMES.HOME: {
      const title = 'CVEon — CVE Intelligence, Risk Scores & Exploit Guides'
      const description = 'Per-CVE risk scores, CISA KEV and EPSS correlation, detection verification and remediation guides — browser-side, private, no tracking.'
      return {
        ...base,
        title,
        description,
        imageAlt: 'CVEon — CVE vulnerability intelligence, risk scores and exploitation guides',
        jsonLd: [websiteLd(description), organizationLd()],
      }
    }

    case ROUTE_NAMES.CVE: {
      const id = r.cveId
      const cve = state?.cveData
      if (!cve) {
        if (state?.__cveError) {
          return {
            ...base,
            title: clampTitle(`${id} — CVE not found or unavailable | ${SITE_NAME}`, 62),
            description: clampText(`No vulnerability analysis is available for ${id}. The identifier may not exist in NVD, or the public feeds may be rate-limiting requests.`, 158),
            robots: ROBOTS_NOINDEX,
            imageAlt: `${id} — CVE not found or unavailable`,
            jsonLd: [],
          }
        }
        return {
          ...base,
          title: `Loading ${id} | ${SITE_NAME}`,
          description: `Loading vulnerability intelligence for ${id}: CVSS, EPSS, CISA KEV status, affected products and remediation.`,
          robots: ROBOTS_NOINDEX,
          jsonLd: [],
        }
      }
      const indexable = state?.indexable !== false
      const faqs = buildCveFaq(cve, state?.buildDate)
      const description = cveDescription(cve)
      const title = cveTitle(cve)
      const lds = [techArticleLd({ route: r, cve, buildDate: state?.buildDate })]
      if (faqs.length) lds.push(faqPageLd(faqs))
      return {
        ...base,
        type: 'article',
        title,
        description,
        robots: indexable ? ROBOTS_INDEX : ROBOTS_NOINDEX,
        imageAlt: cveImageAlt(cve),
        publishedTime: cve.published_date || undefined,
        modifiedTime: cve.modified_date || state?.buildDate || undefined,
        jsonLd: withCommonLd(lds),
      }
    }

    case ROUTE_NAMES.CVE_INDEX: {
      const { page, totalPages, total } = hubPageInfo(r, state)
      const isPaged = page > 1
      const title = isPaged
        ? clampTitle(`CVE Directory — Page ${page} of ${totalPages} | CVEon`, 60)
        : 'CVE Directory — Browse by Year & Severity | CVEon'
      const baseDesc = `Browse ${total ? `${total} ` : ''}CVE vulnerability analyses by publication year and CVSS severity. Each page covers CVSS, EPSS, CISA KEV status, affected products, detection and remediation.`
      const description = withPageSuffix(baseDesc, page, totalPages, 158)
      const items = state?.hub?.items || []
      return {
        ...base,
        title,
        description,
        imageAlt: `CVE Directory — browse vulnerabilities by year and severity${isPaged ? ` (page ${page})` : ''}`,
        jsonLd: withCommonLd([
          collectionPageLd({ route: r, name: title, description, items }),
        ]),
      }
    }

    case ROUTE_NAMES.YEAR: {
      const year = r.year
      const { page, totalPages, total } = hubPageInfo(r, state)
      const isPaged = page > 1
      const title = isPaged
        ? clampTitle(`CVEs Published in ${year} — Page ${page} of ${totalPages} | CVEon`, 60)
        : clampTitle(`CVEs Published in ${year} — Vulnerability Index | CVEon`, 60)
      const baseDesc = `CVE analyses for vulnerabilities published in ${year}${total ? ` (${total} indexed)` : ''}: CVSS severity, EPSS probability, CISA KEV status and links to affected products, detection and remediation.`
      const description = withPageSuffix(baseDesc, page, totalPages, 158)
      const items = state?.hub?.items || []
      return {
        ...base,
        title,
        description,
        imageAlt: `CVEs published in ${year} — vulnerability index${isPaged ? ` (page ${page})` : ''}`,
        jsonLd: withCommonLd([
          collectionPageLd({ route: r, name: `CVEs published in ${year}${isPaged ? ` — page ${page}` : ''}`, description, items }),
        ]),
      }
    }

    case ROUTE_NAMES.SEVERITY: {
      const meta = SEVERITY_META[r.severity] || SEVERITY_META.critical
      const { page, totalPages } = hubPageInfo(r, state)
      const isPaged = page > 1
      const title = isPaged
        ? clampTitle(`${meta.label} CVEs (${meta.range}) — Page ${page} of ${totalPages} | CVEon`, 60)
        : meta.title
      const description = withPageSuffix(meta.description, page, totalPages, 158)
      const items = state?.hub?.items || []
      return {
        ...base,
        title,
        description,
        imageAlt: `${meta.label} CVEs (${meta.range}) — vulnerability index${isPaged ? ` (page ${page})` : ''}`,
        jsonLd: withCommonLd([
          collectionPageLd({ route: r, name: `${meta.label} CVEs (${meta.range})${isPaged ? ` — page ${page}` : ''}`, description, items }),
        ]),
      }
    }

    case ROUTE_NAMES.KEV: {
      const total = state?.kevTotal || state?.kevEntries?.length || null
      const title = 'CISA KEV Catalog — Known Exploited Vulnerabilities | CVEon'
      const description = clampText(`Browse${total ? ` ${total}` : ''} known exploited vulnerabilities from CISA's KEV catalog — CVSS risk scores, EPSS probability, required actions and links to each CVE analysis.`, 158)
      return {
        ...base,
        title,
        description,
        imageAlt: 'CISA KEV catalog — known exploited vulnerabilities',
        jsonLd: withCommonLd([
          datasetLd({
            route: r,
            description: "CISA's Known Exploited Vulnerabilities catalog with enrichment from NVD, FIRST EPSS and Nuclei template metadata.",
            entries: state?.kevEntries || [],
            total,
          }),
        ]),
      }
    }

    case ROUTE_NAMES.BATCH:
    case ROUTE_NAMES.COMPARE: {
      const isBatch = r.name === ROUTE_NAMES.BATCH
      const tool = TOOL_CONTENT[isBatch ? 'batch' : 'compare']
      const title = isBatch
        ? 'Batch CVE Analysis — Triage & Risk Scores | CVEon'
        : 'Compare CVEs — Severity, EPSS & Risk Side by Side | CVEon'
      const description = clampText(isBatch
        ? 'Analyze a list of CVE IDs in one pass: CVSS, EPSS, CISA KEV status and explainable risk scores with CSV export. Runs in your browser — nothing is uploaded.'
        : 'Compare up to three CVEs side by side on CVSS, EPSS, CISA KEV status, exploit availability and contextual risk score to justify remediation order.', 158)
      const lds = [webApplicationLd({ route: r, name: isBatch ? 'Batch CVE Analysis' : 'Compare CVEs', description })]
      if (tool?.faqs?.length) lds.push(faqPageLd(tool.faqs))
      return {
        ...base,
        title,
        description,
        imageAlt: isBatch ? 'Batch CVE analysis — triage and risk scores' : 'Compare CVEs side by side',
        jsonLd: withCommonLd(lds),
      }
    }

    case ROUTE_NAMES.GUIDES: {
      const title = 'Vulnerability Guides — CVSS, EPSS, KEV & Remediation | CVEon'
      const description = clampText('Practical guides to CVSS, EPSS, CISA KEV, vulnerability prioritization, remediation workflows, Nuclei detection templates and CVE record analysis.', 158)
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: siteUrl(r.path),
        inLanguage: 'en',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: GUIDES.length,
          itemListElement: GUIDES.map((g, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: siteUrl(`/guides/${g.slug}/`),
            name: g.title,
          })),
        },
      }
      return {
        ...base,
        title,
        description,
        imageAlt: 'CVE and vulnerability guides',
        jsonLd: withCommonLd([ld]),
      }
    }

    case ROUTE_NAMES.GUIDE: {
      const guide = getGuide(r.slug)
      if (!guide) return buildMetadata({ name: ROUTE_NAMES.NOT_FOUND, path: r.path }, state)
      let title = `${guide.title} | ${SITE_NAME}`
      if (title.length > 62) {
        const colon = guide.title.indexOf(':')
        if (colon > 14) title = `${guide.title.slice(0, colon)} | ${SITE_NAME}`
        else title = `${clampTitle(guide.title, 52)} | ${SITE_NAME}`
      }
      const lds = [articleLd({ guide, route: r })]
      if (guide.faqs?.length) lds.push(faqPageLd(guide.faqs))
      return {
        ...base,
        type: 'article',
        title,
        description: clampText(guide.description, 158),
        imageAlt: guide.title,
        modifiedTime: guide.updated,
        publishedTime: guide.updated,
        jsonLd: withCommonLd(lds),
      }
    }

    case ROUTE_NAMES.ABOUT:
    case ROUTE_NAMES.METHODOLOGY:
    case ROUTE_NAMES.PRIVACY:
    case ROUTE_NAMES.DISCLAIMER: {
      const page = SITE_PAGES[r.name]
      const lds = []
      if (r.name === ROUTE_NAMES.ABOUT) {
        lds.push(webPageLd({ route: r, name: page.title, description: page.description, type: 'AboutPage' }))
        lds.push(organizationLd())
      } else {
        lds.push(webPageLd({ route: r, name: page.title, description: page.description }))
      }
      return {
        ...base,
        title: clampTitle(page.metaTitle, 60),
        description: clampText(page.description, 158),
        imageAlt: `${page.title} — CVEon`,
        jsonLd: withCommonLd(lds),
      }
    }

    default: {
      return {
        ...base,
        title: 'Page Not Found | CVEon',
        description: 'The requested page could not be found. Browse the CVE directory or search for a CVE ID on CVEon.',
        robots: ROBOTS_NOINDEX,
        image: siteUrl('/og/page/home.png'),
        imageAlt: SITE_NAME,
        jsonLd: [],
      }
    }
  }
}

/** Hub view metadata (title/intro) for the base hub route (page 1). */
export function hubMetaForRoute(route) {
  if (route.name === ROUTE_NAMES.YEAR) {
    return {
      slug: `year-${route.year}`,
      kind: 'year',
      value: route.year,
      heading: `CVE Vulnerabilities Published in ${route.year}`,
      title: `CVEs Published in ${route.year}`,
      intro: `Vulnerability analyses for CVEs published in ${route.year}, ranked by contextual risk. Each entry links to CVSS scores, EPSS probability, CISA KEV status, affected versions, detection and remediation for that CVE.`,
    }
  }
  if (route.name === ROUTE_NAMES.SEVERITY) {
    const meta = SEVERITY_META[route.severity] || SEVERITY_META.critical
    return {
      slug: `severity-${route.severity}`,
      kind: 'severity',
      value: route.severity,
      heading: `${meta.label} CVEs (${meta.range})`,
      title: `${meta.label} CVEs`,
      intro: `${meta.label} severity vulnerabilities (${meta.range}) ranked by contextual risk. Each entry links to its CVE analysis with CVSS vector, EPSS probability, CISA KEV status, affected products, detection steps and remediation.`,
    }
  }
  return {
    slug: 'all',
    kind: 'all',
    value: 'all',
    heading: 'CVE Vulnerability Directory',
    title: 'CVE Directory',
    intro: 'Browse indexed CVE analyses by publication year and CVSS severity, or search any CVE ID. Every CVE page combines CVSS, EPSS, CISA KEV status, affected products, detection steps and remediation.',
  }
}

/** Compact list entry for hubs and home lists. */
export function summarizeCve(cve) {
  return {
    cveId: cve.cve_id,
    name: cveDisplayName(cve),
    score: cve.best_cvss?.score ?? null,
    severity: cve.best_cvss?.severity || null,
    kev: Boolean(cve.kev),
    epss: cve.epss?.score ?? null,
    published: cve.published_date || null,
    year: (cve.cve_id.match(/^CVE-(\d{4})-/i) || [])[1] || null,
    cwes: (cve.cwes || []).slice(0, 3),
    products: (cve.products || []).slice(0, 2),
  }
}

