import { describe, it, expect } from 'vitest'
import {
  normalizePath,
  parseRoute,
  routeToPath,
  legacyHashToPath,
  ROUTE_NAMES,
  stripBase,
} from '../src/seo/routes.js'
import {
  buildMetadata,
  cveTitle,
  cveDescription,
  clampText,
  ogImagePath,
} from '../src/seo/metadata.js'
import { evaluateCveQuality, severityBucket } from '../src/seo/quality.js'
import { formatDate } from '../src/utils/formatters.js'
import { buildCveFaq, cveDisplayName, groupAffected } from '../src/seo/content.js'
import { renderHeadTags, escapeJsonForScript } from '../src/seo/head.js'
import { GUIDES } from '../src/data/content/guides.js'

const sampleCve = {
  cve_id: 'CVE-2021-44228',
  description: 'Apache Log4j2 2.0-beta9 through 2.15.0 JNDI features used in configuration, log messages, and parameters do not protect against attacker controlled LDAP and other JNDI related endpoints.',
  published_date: '2021-12-10T10:15:09.143',
  modified_date: '2023-11-07T10:15:09.143',
  cwes: ['CWE-502', 'CWE-400', 'CWE-20'],
  products: ['apache:log4j'],
  affected: [{ part: 'a', vendor: 'apache', product: 'log4j', version: null, vulnerable: true, range: { from: '2.0', fromExclusive: '>=', to: '2.15.0', toExclusive: null } }],
  references: ['https://logging.apache.org/log4j/2.x/security.html'],
  cvss_scores: [{ version: '3.1', score: 10, severity: 'Critical', vector_string: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H' }],
  best_cvss: { version: '3.1', score: 10, severity: 'Critical', vector_string: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H' },
  epss: { score: 0.975, percentile: 0.999, calculated_at: '2026-12-10' },
  kev: {
    vendor: 'Apache',
    product: 'Log4j2',
    vulnerability_name: 'Apache Log4j2 Remote Code Execution Vulnerability',
    date_added: '2021-12-10',
    due_date: '2021-12-24',
    required_action: 'Apply updates per vendor instructions.',
    known_ransomware_campaign_use: true,
  },
  nuclei: { name: 'Apache Log4j2 - Remote Code Execution', severity: 'critical', path: 'http/cves/2021/CVE-2021-44228.yaml' },
  risk: { score: 92, level: 'Critical', priority: 'P1', reasons: ['CISA KEV — confirmed exploited', 'Public exploit code available'] },
}

describe('routes', () => {
  it('normalizes paths with trailing slash', () => {
    expect(normalizePath('/cve/CVE-2021-44228')).toBe('/cve/CVE-2021-44228/')
    expect(normalizePath('/')).toBe('/')
    expect(normalizePath('/index.html')).toBe('/')
    expect(normalizePath('/a//b')).toBe('/a/b/')
  })

  it('parses all route types', () => {
    expect(parseRoute('/').name).toBe(ROUTE_NAMES.HOME)
    expect(parseRoute('/cve/CVE-2021-44228/')).toMatchObject({ name: ROUTE_NAMES.CVE, cveId: 'CVE-2021-44228' })
    expect(parseRoute('/cve/')).toMatchObject({ name: ROUTE_NAMES.CVE_INDEX })
    expect(parseRoute('/cve/page/3/')).toMatchObject({ name: ROUTE_NAMES.CVE_INDEX, page: '3', path: '/cve/page/3/' })
    expect(parseRoute('/cve/page/1/').name).toBe(ROUTE_NAMES.NOT_FOUND)
    expect(parseRoute('/cve/year/2024/page/2/')).toMatchObject({ name: ROUTE_NAMES.YEAR, year: '2024', page: '2', path: '/cve/year/2024/page/2/' })
    expect(parseRoute('/cve/severity/critical/page/4/')).toMatchObject({ name: ROUTE_NAMES.SEVERITY, severity: 'critical', page: '4', path: '/cve/severity/critical/page/4/' })
    expect(parseRoute('/cve/year/2024/')).toMatchObject({ name: ROUTE_NAMES.YEAR, year: '2024' })
    expect(parseRoute('/cve/severity/critical/')).toMatchObject({ name: ROUTE_NAMES.SEVERITY, severity: 'critical' })
    expect(parseRoute('/kev/').name).toBe(ROUTE_NAMES.KEV)
    expect(parseRoute('/batch/').name).toBe(ROUTE_NAMES.BATCH)
    expect(parseRoute('/compare/').name).toBe(ROUTE_NAMES.COMPARE)
    expect(parseRoute('/guides/').name).toBe(ROUTE_NAMES.GUIDES)
    expect(parseRoute('/guides/cvss-vs-epss/')).toMatchObject({ name: ROUTE_NAMES.GUIDE, slug: 'cvss-vs-epss' })
    expect(parseRoute('/about/').name).toBe(ROUTE_NAMES.ABOUT)
    expect(parseRoute('/nope/').name).toBe(ROUTE_NAMES.NOT_FOUND)
    expect(parseRoute('/cve/not-a-cve/').name).toBe(ROUTE_NAMES.NOT_FOUND)
  })

  it('round-trips routeToPath', () => {
    for (const path of ['/', '/kev/', '/batch/', '/compare/', '/cve/', '/cve/year/2024/', '/cve/severity/high/', '/guides/cvss-vs-epss/', '/about/']) {
      expect(routeToPath(parseRoute(path))).toBe(path)
    }
    expect(routeToPath(parseRoute('/cve/CVE-2021-44228'))).toBe('/cve/CVE-2021-44228/')
    expect(routeToPath(parseRoute('/cve/year/2024/page/2/'))).toBe('/cve/year/2024/page/2/')
    expect(routeToPath(parseRoute('/cve/severity/critical/page/4/'))).toBe('/cve/severity/critical/page/4/')
    expect(routeToPath(parseRoute('/cve/page/3/'))).toBe('/cve/page/3/')
  })

  it('maps legacy hash URLs', () => {
    expect(legacyHashToPath('#/cve/CVE-2021-44228')).toBe('/cve/CVE-2021-44228/')
    expect(legacyHashToPath('#/batch')).toBe('/batch/')
    expect(legacyHashToPath('#/kev')).toBe('/kev/')
    expect(legacyHashToPath('#/')).toBe(null)
    expect(legacyHashToPath('#/nonsense')).toBe(null)
  })

  it('strips deployment base path', () => {
    expect(stripBase('/cveon/cve/CVE-2021-44228/', '/cveon/')).toBe('/cve/CVE-2021-44228/')
    expect(stripBase('/', '/cveon/')).toBe('/')
    expect(stripBase('/kev/', '/')).toBe('/kev/')
  })
})

describe('quality gate', () => {
  it('accepts a rich CVE record', () => {
    expect(evaluateCveQuality(sampleCve).indexable).toBe(true)
  })
  it('rejects thin records', () => {
    const thin = { cve_id: 'CVE-2024-0001', description: 'n/a', cwes: [], products: [], best_cvss: null }
    expect(evaluateCveQuality(thin).indexable).toBe(false)
  })
  it('accepts concise KEV vendor descriptions (>= 20 chars)', () => {
    const kevCve = {
      cve_id: 'CVE-2023-3519',
      description: 'Unauthenticated remote code execution',
      cwes: ['CWE-94'],
      products: ['fortinet:fortios'],
      best_cvss: { score: 9.8, severity: 'Critical' },
      epss: { score: 0.5 },
      kev: { vulnerability_name: 'Fortinet FortiOS RCE' },
      nuclei: { name: 'Fortinet FortiOS RCE' },
    }
    expect(evaluateCveQuality(kevCve).indexable).toBe(true)
  })
  it('maps severity buckets', () => {
    expect(severityBucket(9.8)).toBe('critical')
    expect(severityBucket(7.5)).toBe('high')
    expect(severityBucket(5)).toBe('medium')
    expect(severityBucket(2)).toBe('low')
    expect(severityBucket(null)).toBe('unknown')
  })
})

describe('date formatting', () => {
  it('formats dates in UTC so SSR and browsers agree', () => {
    expect(formatDate('2021-12-10T04:45:09.143Z')).toBe('Dec 10, 2021')
    expect(formatDate('2026-12-10')).toBe('Dec 10, 2026')
    expect(formatDate(null)).toBe('—')
  })
})

describe('CVE metadata', () => {
  const route = parseRoute('/cve/CVE-2021-44228/')
  const state = { route, cveData: sampleCve, indexable: true, buildDate: '2026-12-10T00:00:00.000Z' }

  it('builds a unique, bounded title and description', () => {
    const meta = buildMetadata(route, state)
    expect(meta.title).toContain('CVE-2021-44228')
    expect(meta.title.length).toBeLessThanOrEqual(60)
    expect(meta.description.startsWith('CVE-2021-44228')).toBe(true)
    expect(meta.description.length).toBeLessThanOrEqual(160)
    expect((meta.description.match(/…/g) || []).length).toBeLessThanOrEqual(1)
    expect(meta.description).toContain('CISA KEV')
    expect(meta.canonical).toMatch(/\/cve\/CVE-2021-44228\/$/)
    expect(meta.robots.startsWith('index')).toBe(true)
    expect(meta.jsonLd.length).toBeGreaterThanOrEqual(2)
    const types = meta.jsonLd.map(x => x['@type'])
    expect(types).toContain('TechArticle')
    expect(types).toContain('FAQPage')
    expect(types).toContain('BreadcrumbList')
  })

  it('marks non-prerendered/thin CVEs noindex', () => {
    const meta = buildMetadata(route, { ...state, indexable: false })
    expect(meta.robots.startsWith('noindex')).toBe(true)
  })

  it('uses error metadata instead of a loading title when a live lookup fails', () => {
    const r = parseRoute('/cve/CVE-2099-99999/')
    const meta = buildMetadata(r, { __cveError: true, __cveLoading: false })
    expect(meta.title).toContain('not found')
    expect(meta.robots.startsWith('noindex')).toBe(true)
  })

  it('varies title and description by CVE data (not generic)', () => {
    const other = {
      ...sampleCve,
      cve_id: 'CVE-2023-44487',
      best_cvss: { version: '3.1', score: 7.5, severity: 'High', vector_string: null },
      kev: null,
      epss: { score: 0.31, percentile: 0.9 },
      description: 'The HTTP/2 protocol allows a denial of service because request cancellation can reset many streams quickly.',
    }
    const otherRoute = parseRoute('/cve/CVE-2023-44487/')
    const a = buildMetadata(route, state)
    const b = buildMetadata(otherRoute, { ...state, route: otherRoute, cveData: other })
    expect(a.title).not.toBe(b.title)
    expect(a.description).not.toBe(b.description)
    expect(a.image).not.toBe(b.image)
    expect(cveTitle(other)).not.toContain('KEV')
    expect(cveDescription(other)).toContain('CVSS 7.5')
  })

  it('renders FAQ entries from data', () => {
    const faqs = buildCveFaq(sampleCve, state.buildDate)
    expect(faqs.length).toBeGreaterThanOrEqual(3)
    const joined = faqs.map(f => f.a).join(' ')
    expect(joined).toContain('CISA')
    expect(joined).toContain('10.0')
    expect(joined).toContain('Nuclei')
  })

  it('builds unique titles for every guide and static route', () => {
    const seen = new Set()
    for (const g of GUIDES) {
      const r = parseRoute(`/guides/${g.slug}/`)
      const meta = buildMetadata(r, { route: r })
      expect(meta.title.length).toBeLessThanOrEqual(75)
      expect(meta.description.length).toBeLessThanOrEqual(160)
      expect(seen.has(meta.title)).toBe(false)
      seen.add(meta.title)
      expect(meta.jsonLd.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('builds unique paginated hub metadata', () => {
    const hubState = (page, totalPages) => ({
      hub: { items: [], total: 500, page, totalPages, title: 'CVEs Published in 2024', heading: 'CVE Vulnerabilities Published in 2024', intro: 'x' },
    })
    for (const p of ['/cve/', '/cve/page/2/', '/cve/year/2024/', '/cve/year/2024/page/2/', '/cve/severity/critical/', '/cve/severity/critical/page/3/']) {
      const r = parseRoute(p)
      const meta = buildMetadata(r, hubState(Number(r.page || 1), 5))
      expect(meta.canonical).toMatch(new RegExp(`${p}$`))
      expect(meta.description.length).toBeLessThanOrEqual(160)
      expect(meta.title.length).toBeLessThanOrEqual(60)
    }
  })

  it('has no duplicate hub metadata across pages', () => {
    const titles = new Set()
    const descs = new Set()
    for (let page = 1; page <= 4; page++) {
      for (const base of ['/cve/', '/cve/year/2024/', '/cve/severity/critical/']) {
        const p = page === 1 ? base : `${base}page/${page}/`
        const r = parseRoute(p)
        const meta = buildMetadata(r, { hub: { items: [], total: 500, page, totalPages: 4, title: 'T', heading: 'H', intro: 'x' } })
        expect(titles.has(meta.title)).toBe(false)
        titles.add(meta.title)
        expect(descs.has(meta.description)).toBe(false)
        descs.add(meta.description)
      }
    }
  })

  it('has unique home / kev / hub metadata', () => {
    const routes = ['/', '/kev/', '/batch/', '/compare/', '/cve/', '/cve/year/2024/', '/cve/severity/critical/', '/about/', '/methodology/', '/privacy/', '/disclaimer/']
    const titles = new Set()
    const descriptions = new Set()
    for (const p of routes) {
      const r = parseRoute(p)
      const meta = buildMetadata(r, { route: r, hub: { items: [], total: 0, heading: 'CVE directory', title: 'CVE Directory', intro: 'x' }, kevEntries: [], kevTotal: 1400 })
      expect(titles.has(meta.title)).toBe(false)
      expect(descriptions.has(meta.description)).toBe(false)
      titles.add(meta.title)
      descriptions.add(meta.description)
      expect(meta.canonical).toMatch(new RegExp(`${p}$`))
      expect(meta.robots.startsWith('index')).toBe(true)
      expect(meta.jsonLd.length).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('head rendering', () => {
  it('escapes and emits tags', () => {
    const html = renderHeadTags({
      title: 'A & B <tag>',
      description: 'Desc "quoted"',
      robots: 'index, follow',
      canonical: 'https://example.com/x/',
      image: 'https://example.com/og.png',
      jsonLd: [{ '@type': 'Thing', name: '</script><x>' }],
    })
    expect(html).toContain('<title>A &amp; B &lt;tag&gt;</title>')
    expect(html).toContain('content="Desc &quot;quoted&quot;"')
    expect(html).toContain('<link rel="canonical" href="https://example.com/x/" />')
    expect(html).toContain('property="og:image"')
    expect(html).toContain('application/ld+json')
    expect(html).not.toContain('</script><x>')
    expect(escapeJsonForScript({ a: '<b>' })).not.toContain('<')
  })
})

describe('content helpers', () => {
  it('groups affected ranges', () => {
    const groups = groupAffected(sampleCve)
    expect(groups[0].ranges[0]).toContain('2.0')
  })
  it('derives display name and OG path', () => {
    expect(cveDisplayName(sampleCve)).toContain('Log4j2')
    expect(ogImagePath(parseRoute('/cve/CVE-2021-44228/'))).toBe('/og/cve/CVE-2021-44228.png')
    expect(ogImagePath(parseRoute('/'))).toBe('/og/page/home.png')
    expect(ogImagePath(parseRoute('/cve/year/2024/page/2/'))).toBe('/og/page/year-2024-p2.png')
  })
  it('clamps text at a word boundary', () => {
    const out = clampText('The quick brown fox jumps over the lazy dog', 20)
    expect(out.length).toBeLessThanOrEqual(20)
    expect(out.endsWith('…')).toBe(true)
  })
})
