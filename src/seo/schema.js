/**
 * JSON-LD structured-data builders. Pure functions returning plain objects;
 * the SSR head renderer and the client head manager serialize them.
 */

import { SITE_NAME, SITE_URL, siteUrl } from './config.js'
import { cveDisplayName } from './content.js'

const CONTEXT = 'https://schema.org'

export function organizationLd() {
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    name: SITE_NAME,
    url: siteUrl('/'),
    logo: {
      '@type': 'ImageObject',
      url: siteUrl('/logo.png'),
      width: 512,
      height: 512,
    },
    sameAs: ['https://github.com/prince673/cveon'],
  }
}

export function websiteLd(description) {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'CVEon Vulnerability Intelligence',
    url: siteUrl('/'),
    description,
    inLanguage: 'en',
  }
}

export function breadcrumbLd(items) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: siteUrl(item.path),
    })),
  }
}

export function techArticleLd({ route, cve, buildDate }) {
  const name = cveDisplayName(cve)
  const article = {
    '@context': CONTEXT,
    '@type': 'TechArticle',
    headline: `${cve.cve_id} — ${name}`.slice(0, 110),
    description: `Analysis of ${cve.cve_id}: CVSS, EPSS, CISA KEV status, affected products, detection and remediation.`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': siteUrl(route.path) },
    url: siteUrl(route.path),
    inLanguage: 'en',
    articleSection: 'Vulnerability Intelligence',
    keywords: [cve.cve_id, name, ...(cve.cwes || []).slice(0, 4), cve.kev ? 'CISA KEV' : null]
      .filter(Boolean)
      .join(', '),
    author: { '@type': 'Organization', name: SITE_NAME, url: siteUrl('/') },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: siteUrl('/logo.png'), width: 512, height: 512 },
    },
    datePublished: cve.published_date || buildDate || undefined,
    dateModified: cve.modified_date || buildDate || undefined,
  }
  if (cve.best_cvss?.score != null) {
    article.about = {
      '@type': 'SoftwareSourceCode',
      name: (cve.products || [])[0] || name,
      description: `Affected software: ${(cve.products || []).slice(0, 4).join(', ') || 'see NVD record'}`,
    }
  }
  return article
}

export function faqPageLd(faqs) {
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

export function articleLd({ guide, route }) {
  const url = siteUrl(route.path)
  return {
    '@context': CONTEXT,
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    articleSection: guide.category,
    inLanguage: 'en',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    datePublished: guide.updated,
    dateModified: guide.updated,
    author: { '@type': 'Organization', name: SITE_NAME, url: siteUrl('/') },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: siteUrl('/logo.png'), width: 512, height: 512 },
    },
  }
}

export function collectionPageLd({ route, name, description, items = [] }) {
  const url = siteUrl(route.path)
  const listed = items.slice(0, 200)
  const ld = {
    '@context': CONTEXT,
    '@type': 'CollectionPage',
    name,
    description,
    url,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: siteUrl('/') },
  }
  if (listed.length) {
    ld.mainEntity = {
      '@type': 'ItemList',
      numberOfItems: listed.length,
      itemListElement: listed.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: siteUrl(`/cve/${item.cveId || item.cve_id}/`),
        name: item.cveId || item.cve_id,
      })),
    }
  }
  return ld
}

export function datasetLd({ route, description, entries = [], total = null }) {
  const url = siteUrl(route.path)
  const ld = {
    '@context': CONTEXT,
    '@type': 'Dataset',
    name: 'CISA Known Exploited Vulnerabilities (KEV) Catalog',
    description: total
      ? `${description} (${total} entries in the current catalog snapshot)`
      : description,
    url,
    isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: 'Cybersecurity and Infrastructure Security Agency (CISA)', url: 'https://www.cisa.gov/' },
    distribution: {
      '@type': 'DataDownload',
      contentUrl: 'https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json',
      encodingFormat: 'application/json',
    },
    keywords: ['CISA KEV', 'known exploited vulnerabilities', 'CVE', 'exploitation'],
    variableMeasured: ['CVE ID', 'vendor', 'product', 'date added', 'due date', 'required action'],
  }
  if (entries.length) {
    ld.mainEntity = {
      '@type': 'ItemList',
      numberOfItems: entries.length,
      itemListElement: entries.slice(0, 100).map((e, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: siteUrl(`/cve/${e.cve_id}/`),
        name: e.cve_id,
      })),
    }
  }
  return ld
}

export function webApplicationLd({ route, name, description }) {
  return {
    '@context': CONTEXT,
    '@type': 'WebApplication',
    name,
    description,
    url: siteUrl(route.path),
    applicationCategory: 'SecurityApplication',
    operatingSystem: 'Any modern web browser',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL ? siteUrl('/') : undefined },
  }
}

export function webPageLd({ route, name, description, type = 'WebPage' }) {
  return {
    '@context': CONTEXT,
    '@type': type,
    name,
    description,
    url: siteUrl(route.path),
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: siteUrl('/') },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: siteUrl('/') },
  }
}
