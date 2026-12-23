#!/usr/bin/env node
/**
 * Standalone validator for the generated static site in dist/:
 *   npm run seo:validate [-- <dist-dir>] [--site-url https://...]
 *
 * Checks:
 *  - unique titles / descriptions / canonicals; decoded length limits
 *  - required tags on indexable pages, valid JSON-LD, one <h1>, html lang
 *  - Open Graph image files exist
 *  - internal <a href> links resolve to generated pages
 *  - no orphan indexable pages (every indexable page has an inbound link)
 *  - JSON-LD ItemList numberOfItems matches itemListElement
 *  - sitemap coverage equals the set of indexable canonicals; robots.txt
 */
import fsp from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..', '..')

const args = process.argv.slice(2)
function argValue(flag) {
  const idx = args.indexOf(flag)
  return idx >= 0 ? args[idx + 1] : null
}
const distDir = path.resolve(root, argValue('--dist') || 'dist')
const siteUrlArg = argValue('--site-url') || process.env.SITE_URL || process.env.VITE_SITE_URL

function decodeEntities(s) {
  return String(s || '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function extractAttr(tag, attr) {
  const m = tag.match(new RegExp(`${attr}="([^"]*)"`, 'i'))
  return m ? decodeEntities(m[1]) : ''
}

function parsePage(file, html) {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i)
  const descTag = html.match(/<meta\s+name="description"[^>]*>/i)?.[0] || ''
  const robotsTag = html.match(/<meta\s+name="robots"[^>]*>/i)?.[0] || ''
  const canonicalTag = html.match(/<link\s+rel="canonical"[^>]*>/i)?.[0] || ''
  const ogImage = html.match(/<meta\s+property="og:image"[^>]*>/i)?.[0] || ''
  const jsonLdRaw = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map(m => m[1])
  const jsonLd = []
  const jsonLdErrors = []
  for (const raw of jsonLdRaw) {
    try {
      jsonLd.push(JSON.parse(raw))
    } catch (err) {
      jsonLdErrors.push(err.message)
    }
  }
  const anchors = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m => decodeEntities(m[1]))
  return {
    file,
    title: titleMatch ? decodeEntities(titleMatch[1].trim()) : '',
    description: extractAttr(descTag, 'content'),
    robots: extractAttr(robotsTag, 'content'),
    canonical: extractAttr(canonicalTag, 'href'),
    jsonLd,
    jsonLdErrors,
    anchors,
    h1Count: (html.match(/<h1[\s>]/g) || []).length,
    ogImage: extractAttr(ogImage, 'content'),
    lang: (html.match(/<html[^>]*lang="([^"]+)"/i) || [])[1] || '',
  }
}

async function walk(dir) {
  const out = []
  const entries = await fsp.readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else if (entry.name === 'index.html' || entry.name === '404.html') out.push(full)
  }
  return out
}

function normalizeUrl(url) {
  try {
    const u = new URL(url)
    const p = u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`
    return `${u.origin}${p}`
  } catch {
    return url
  }
}

function checkItemLists(ld, where, errors) {
  if (!ld || typeof ld !== 'object') return
  if (Array.isArray(ld)) {
    for (const item of ld) checkItemLists(item, where, errors)
    return
  }
  if (ld['@type'] === 'ItemList' && Array.isArray(ld.itemListElement)) {
    if (ld.numberOfItems !== ld.itemListElement.length) {
      errors.push(`${where}: ItemList numberOfItems (${ld.numberOfItems}) != itemListElement (${ld.itemListElement.length})`)
    }
  }
  for (const value of Object.values(ld)) {
    if (value && typeof value === 'object') checkItemLists(value, where, errors)
  }
}

const errors = []
const warnings = []

if (!(await fsp.stat(distDir).catch(() => null))) {
  console.error(`[seo:validate] dist directory not found: ${distDir}`)
  process.exit(1)
}

const files = await walk(distDir)
const pages = []
for (const file of files) {
  const html = await fsp.readFile(file, 'utf8')
  pages.push(parsePage(path.relative(distDir, file).replace(/\\/g, '/'), html))
}

if (!pages.length) errors.push('no HTML files found in dist')

const siteUrl = String(
  siteUrlArg || pages.find(p => p.canonical)?.canonical?.replace(/\/[^/]*\/?$/, '') || ''
).replace(/\/+$/, '')
const basePath = (() => {
  try {
    const p = new URL(siteUrl).pathname.replace(/\/+$/, '')
    return p && p !== '/' ? `${p}/` : '/'
  } catch {
    return '/'
  }
})()

// Resolve an internal/href URL to a file in dist, or null when external.
function localFileFor(href) {
  // Any URL scheme (http, https, ftp, mailto, …), protocol-relative URL or
  // fragment is external and not checked as a local file.
  if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('#')) return null
  let u = href.split('#')[0].split('?')[0]
  if (!u) return null
  let rel
  if (u.startsWith('/')) {
    if (basePath !== '/' && u.startsWith(basePath)) rel = u.slice(basePath.length)
    else if (u === basePath.slice(0, -1)) rel = ''
    else if (basePath === '/') rel = u.slice(1)
    else return { external: true, u }
  } else {
    // relative URL — not used in generated markup, resolve against root
    rel = u.replace(/^\.\//, '')
  }
  const candidates = rel === '' || rel.endsWith('/')
    ? [path.join(distDir, rel, 'index.html')]
    : [path.join(distDir, rel), path.join(distDir, rel, 'index.html')]
  return { candidates }
}

const pageAbsSet = new Set(pages.map(p => path.resolve(distDir, p.file)))
const titles = new Map()
const descriptions = new Map()
const canonicals = new Map()
const indexableCanonicals = new Set()
const indexablePages = []
const inbound = new Map()

for (const page of pages) {
  const where = page.file
  for (const err of page.jsonLdErrors) errors.push(`${where}: invalid JSON-LD (${err})`)
  for (const ld of page.jsonLd) checkItemLists(ld, where, errors)

  // Count inbound internal links for orphan detection.
  for (const href of page.anchors) {
    const resolved = localFileFor(href)
    if (!resolved || resolved.external) continue
    const target = resolved.candidates.map(c => path.resolve(c)).find(c => pageAbsSet.has(c))
    if (!target) continue
    const rel = path.relative(distDir, target).split(path.sep).join('/')
    if (rel === where) continue
    inbound.set(rel, (inbound.get(rel) || 0) + 1)
  }

  if (where === '404.html') {
    if (!page.robots.startsWith('noindex')) errors.push('404.html must be noindex')
    if (page.canonical) errors.push('404.html must not have a canonical')
    if (page.h1Count !== 1) errors.push(`${where}: expected 1 <h1>, found ${page.h1Count}`)
    continue
  }

  const indexable = page.robots.startsWith('index')
  if (!page.title) errors.push(`${where}: missing <title>`)
  if (!page.description) errors.push(`${where}: missing meta description`)
  if (!page.robots) errors.push(`${where}: missing meta robots`)
  if (!page.lang) errors.push(`${where}: missing <html lang>`)
  if (!page.ogImage) errors.push(`${where}: missing og:image`)
  if (page.h1Count !== 1) errors.push(`${where}: expected 1 <h1>, found ${page.h1Count}`)
  if ([...page.title].length > 60) errors.push(`${where}: title too long (${[...page.title].length})`)
  if ([...page.description].length > 160) errors.push(`${where}: description too long (${[...page.description].length})`)

  for (const ld of page.jsonLd) {
    if (indexable && !ld) errors.push(`${where}: empty JSON-LD script`)
  }

  if (indexable) {
    if (!page.canonical) errors.push(`${where}: missing canonical`)
    if (!page.jsonLd.length) errors.push(`${where}: missing JSON-LD`)
    if (page.canonical) indexableCanonicals.add(normalizeUrl(page.canonical))
    indexablePages.push(page)
  }
  if (page.canonical && siteUrl && !page.canonical.startsWith(siteUrl)) {
    errors.push(`${where}: canonical outside site (${page.canonical})`)
  }

  // Open Graph image must exist as a generated file.
  if (page.ogImage) {
    const m = page.ogImage.match(/^https?:\/\/[^/]+(\/.*)$/)
    if (m) {
      let p = m[1]
      if (basePath !== '/' && p.startsWith(basePath)) p = p.slice(basePath.length - 1)
      const ogFile = path.join(distDir, p.replace(/^\/+/, ''))
      if (!(await fsp.stat(ogFile).catch(() => null))) errors.push(`${where}: og:image file missing (${p})`)
    }
  }

  if (page.title) {
    if (titles.has(page.title)) errors.push(`duplicate title "${page.title}": ${titles.get(page.title)} & ${where}`)
    else titles.set(page.title, where)
  }
  if (page.description) {
    if (descriptions.has(page.description)) errors.push(`duplicate description: ${descriptions.get(page.description)} & ${where}`)
    else descriptions.set(page.description, where)
  }
  if (page.canonical) {
    if (canonicals.has(page.canonical)) errors.push(`duplicate canonical ${page.canonical}: ${canonicals.get(page.canonical)} & ${where}`)
    else canonicals.set(page.canonical, where)
  }
}

// Internal anchor integrity across all pages.
for (const page of pages) {
  for (const href of page.anchors) {
    const resolved = localFileFor(href)
    if (!resolved) continue
    if (resolved.external) {
      errors.push(`${page.file}: internal link outside base path (${href})`)
      continue
    }
    if (!resolved.candidates.some(c => pageAbsSet.has(path.resolve(c)))) {
      errors.push(`${page.file}: broken internal link (${href})`)
    }
  }
}

// Orphan check: every indexable page except the home page must have at least
// one inbound internal link from another generated page.
const orphans = []
for (const page of indexablePages) {
  if (page.file === 'index.html') continue
  const count = inbound.get(page.file) || 0
  if (count === 0) orphans.push(page.file)
}
if (orphans.length) {
  errors.push(`${orphans.length} orphan indexable page(s) with no inbound internal links (first: ${orphans.slice(0, 5).join(', ')})`)
}

// Sitemap + robots checks
const sitemapIndex = await fsp.readFile(path.join(distDir, 'sitemap.xml'), 'utf8').catch(() => null)
if (!sitemapIndex) {
  errors.push('missing sitemap.xml')
} else {
  const sitemapLocs = [...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
  const sitemapUrls = new Set()
  for (const loc of sitemapLocs) {
    const filename = new URL(loc).pathname.split('/').pop()
    const xml = await fsp.readFile(path.join(distDir, filename), 'utf8').catch(() => null)
    if (!xml) {
      errors.push(`sitemap referenced but missing: ${filename}`)
      continue
    }
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) sitemapUrls.add(normalizeUrl(m[1]))
  }
  for (const url of sitemapUrls) {
    if (!indexableCanonicals.has(url)) errors.push(`sitemap URL is not an indexable page: ${url}`)
  }
  const missingFromSitemap = [...indexableCanonicals].filter(u => !sitemapUrls.has(u))
  if (missingFromSitemap.length) {
    errors.push(`${missingFromSitemap.length} indexable page(s) missing from sitemaps (first: ${missingFromSitemap[0]})`)
  }
}

const robotsTxt = await fsp.readFile(path.join(distDir, 'robots.txt'), 'utf8').catch(() => null)
if (!robotsTxt) errors.push('missing robots.txt')
else if (!/Sitemap:\s*https?:\/\//i.test(robotsTxt)) errors.push('robots.txt has no Sitemap line')

const indexableCount = pages.filter(p => p.robots.startsWith('index')).length
console.log(`[seo:validate] checked ${pages.length} HTML files (${indexableCount} indexable)`)
for (const w of warnings.slice(0, 10)) console.log('[seo:validate] warn:', w)
if (errors.length) {
  for (const e of errors.slice(0, 40)) console.error('[seo:validate] ERROR:', e)
  console.error(`[seo:validate] FAILED with ${errors.length} error(s)`)
  process.exit(1)
}
console.log(`[seo:validate] OK — ${pages.length} pages, ${titles.size} unique titles, ${descriptions.size} unique descriptions, ${canonicals.size} unique canonicals, 0 broken links, 0 orphans`)
