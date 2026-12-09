/**
 * Build a compact, per-year index of ProjectDiscovery's Nuclei CVE templates.
 *
 * Source: https://github.com/projectdiscovery/nuclei-templates/blob/main/cves.json
 * (JSON Lines — one template per line.)
 *
 * Output: src/data/nuclei/<year>.json
 *   { "CVE-2021-44228": ["Apache Log4j2 Remote Code Injection", "critical", "http/cves/2021/CVE-2021-44228.yaml"] }
 *
 * The generated files are committed so the site stays static and offline-first.
 * Refresh with: npm run data:nuclei
 */

import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const SOURCE = 'https://raw.githubusercontent.com/projectdiscovery/nuclei-templates/main/cves.json'
const OUT_DIR = new URL('../src/data/nuclei/', import.meta.url)
const ID_RE = /^CVE-\d{4}-\d{4,}$/

async function fetchRows() {
  const res = await fetch(SOURCE, { headers: { 'user-agent': 'cveon-index-builder' } })
  if (!res.ok) throw new Error(`Nuclei index download failed: HTTP ${res.status}`)
  const text = await res.text()
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      rows.push(JSON.parse(trimmed))
    } catch {
      // Skip malformed lines instead of failing the whole build.
    }
  }
  return rows
}

const rows = await fetchRows()
const byYear = {}
let count = 0

for (const row of rows) {
  const id = String(row.ID || '').toUpperCase()
  if (!ID_RE.test(id)) continue

  const info = row.Info || {}
  const name = String(info.Name || '').trim()
  const severity = String(info.Severity || 'unknown').toLowerCase()
  const path = String(row.file_path || '').trim()
  if (!name || !path) continue

  const year = id.slice(4, 8)
  byYear[year] ||= {}
  byYear[year][id] = [name, severity, path]
  count += 1
}

if (count < 1000) {
  throw new Error(`Refusing to write an index with only ${count} templates`)
}

await mkdir(OUT_DIR, { recursive: true })

const years = Object.keys(byYear).sort()
for (const year of years) {
  const entries = Object.keys(byYear[year]).sort().map(k => [k, byYear[year][k]])
  const payload = Object.fromEntries(entries)
  await writeFile(new URL(`${year}.json`, OUT_DIR), JSON.stringify(payload) + '\n')
}

const meta = {
  source: 'https://github.com/projectdiscovery/nuclei-templates',
  file: 'cves.json',
  generated: new Date().toISOString().slice(0, 10),
  templates: count,
  years,
  severityLevels: ['low', 'medium', 'high', 'critical'],
}

// Keep the previous generation date when the data itself did not change, so
// refreshes do not churn the file or the UI date.
let previous = ''
try {
  previous = await readFile(new URL('meta.json', OUT_DIR), 'utf8')
} catch {
  // First run.
}
if (previous) {
  try {
    const old = JSON.parse(previous)
    if (old.templates === count && JSON.stringify(old.years) === JSON.stringify(years)) {
      meta.generated = old.generated
    }
  } catch {
    // Ignore a corrupt meta file.
  }
}
await writeFile(new URL('meta.json', OUT_DIR), JSON.stringify(meta, null, 2) + '\n')

console.log(`Wrote ${count} Nuclei CVE templates across ${years.length} years to ${fileURLToPath(OUT_DIR)}`)
