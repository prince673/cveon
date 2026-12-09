/**
 * Validate the shipped detection data.
 *
 * 1. Every Nuclei index file matches the meta count and has well-formed
 *    entries (CVE id, name, severity, template path ending in <CVE>.yaml).
 * 2. No guide command fails a hard verification check (syntax or safety).
 *
 * Run in CI after installing dependencies: npm run check:detections
 */

import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import GUIDES from '../src/data/guideTemplates.js'
import { verifyDetection } from '../src/utils/detectionVerify.js'

const NUCLEI_DIR = new URL('../src/data/nuclei/', import.meta.url)
const ID_RE = /^CVE-\d{4}-\d{4,}$/
const SEVERITIES = new Set(['low', 'medium', 'high', 'critical', 'unknown'])

const problems = []
const note = message => problems.push(message)

// ── Nuclei index ────────────────────────────────────────────────────────────
const meta = JSON.parse(await readFile(new URL('meta.json', NUCLEI_DIR), 'utf8'))
const files = (await readdir(NUCLEI_DIR)).filter(f => /^\d{4}\.json$/.test(f)).sort()

if (files.length !== meta.years.length) {
  note(`meta.json lists ${meta.years.length} years but ${files.length} index files exist`)
}

let total = 0
for (const file of files) {
  const year = file.slice(0, 4)
  const index = JSON.parse(await readFile(new URL(file, NUCLEI_DIR), 'utf8'))

  for (const [id, record] of Object.entries(index)) {
    total += 1
    if (!ID_RE.test(id)) note(`${file}: invalid CVE id ${id}`)
    if (id.slice(4, 8) !== year) note(`${file}: ${id} is stored in the wrong year file`)
    if (!Array.isArray(record) || record.length !== 3) {
      note(`${file}: ${id} is not a [name, severity, path] record`)
      continue
    }
    const [name, severity, path] = record
    if (!name || typeof name !== 'string') note(`${file}: ${id} has no template name`)
    if (!SEVERITIES.has(severity)) note(`${file}: ${id} has unknown severity "${severity}"`)
    if (!path.endsWith(`${id}.yaml`)) note(`${file}: ${id} path does not end in ${id}.yaml (${path})`)
  }
}

if (total !== meta.templates) {
  note(`meta.json says ${meta.templates} templates but the files contain ${total}`)
}
if (total < 1000) {
  note(`only ${total} templates indexed — expected the full Nuclei CVE catalog`)
}

// ── Guide commands ──────────────────────────────────────────────────────────
let commandCount = 0
for (const [key, guide] of Object.entries(GUIDES)) {
  for (const group of ['detect', 'exploit', 'mitigate']) {
    for (const step of guide[group] || []) {
      if (!step.cmd) continue
      commandCount += 1
      // Detection steps must be passive. Exploitation and mitigation tabs may
      // legitimately contain shells and dumps; the UI does not verify those.
      if (group !== 'detect') continue
      const { verdict, checks } = verifyDetection(step.cmd, { spec: { cveId: null, signals: [] } })
      if (verdict === 'failed') {
        const failed = checks.filter(c => c.status === 'fail').map(c => c.detail).join(' ')
        note(`${key}/${group}: "${step.cmd.slice(0, 70)}" failed — ${failed}`)
      }
    }
  }
}

// ── Report ─────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`Detection data check failed (${problems.length} problem(s)):`)
  for (const problem of problems) console.error(` - ${problem}`)
  process.exit(1)
}

console.log(
  `Detection data OK: ${total} Nuclei templates across ${files.length} years, ` +
  `${commandCount} guide commands, 0 hard failures.`,
)
console.log(`Index: ${fileURLToPath(NUCLEI_DIR)}`)
