/**
 * Sitemap index, per-year CVE sitemaps, static sitemap and robots.txt.
 * Only indexable pages (robots starts with "index") are submitted.
 */
import fsp from 'node:fs/promises'
import path from 'node:path'

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function dateOnly(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 10)
}

function renderUrlset(urls) {
  const body = urls.map(u => {
    const lastmod = dateOnly(u.lastmod) || ''
    return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`
  }).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

/**
 * @param {string} outDir - dist directory
 * @param {string} siteUrl - absolute site root without trailing slash
 * @param {Array<{route: object, meta: object, lastmod?: string}>} records
 * @param {string} buildDate - ISO timestamp
 */
export async function writeSitemaps(outDir, siteUrl, records, buildDate) {
  const indexable = records.filter(r => String(r.meta?.robots || '').startsWith('index') && r.meta?.canonical)

  const cveByYear = new Map()
  const staticUrls = []
  for (const rec of indexable) {
    const entry = { loc: rec.meta.canonical, lastmod: rec.lastmod || buildDate }
    if (rec.route.name === 'cve') {
      const year = (rec.route.cveId.match(/^CVE-(\d{4})-/i) || [])[1] || 'unknown'
      if (!cveByYear.has(year)) cveByYear.set(year, [])
      cveByYear.get(year).push(entry)
    } else {
      staticUrls.push(entry)
    }
  }

  const sitemapFiles = []
  if (staticUrls.length) {
    const xml = renderUrlset(staticUrls)
    await fsp.writeFile(path.join(outDir, 'sitemap-static.xml'), xml)
    sitemapFiles.push({ loc: `${siteUrl}/sitemap-static.xml`, lastmod: buildDate, count: staticUrls.length })
  }

  const years = [...cveByYear.keys()].sort((a, b) => b.localeCompare(a))
  for (const year of years) {
    const urls = cveByYear.get(year)
    const xml = renderUrlset(urls)
    const filename = `sitemap-cve-${year}.xml`
    await fsp.writeFile(path.join(outDir, filename), xml)
    sitemapFiles.push({ loc: `${siteUrl}/${filename}`, lastmod: buildDate, count: urls.length })
  }

  const indexXml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapFiles.map(f => {
      const lastmod = dateOnly(f.lastmod) || ''
      return `  <sitemap>\n    <loc>${escapeXml(f.loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </sitemap>`
    }).join('\n') +
    `\n</sitemapindex>\n`
  await fsp.writeFile(path.join(outDir, 'sitemap.xml'), indexXml)

  const robots = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /data/',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
  await fsp.writeFile(path.join(outDir, 'robots.txt'), robots)

  return {
    indexable: indexable.length,
    files: sitemapFiles,
  }
}
