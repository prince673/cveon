/**
 * Data-driven content helpers shared by the CVE page component, the metadata
 * builders, the structured-data builders and the build-time SSR entry.
 * Everything here is pure and deterministic so SSR HTML and client hydration
 * always agree.
 */

const CWE_NAMES = {
  'CWE-79': 'Cross-site Scripting (XSS)',
  'CWE-80': 'Basic XSS',
  'CWE-89': 'SQL Injection',
  'CWE-564': 'SQL Injection: Hibernate',
  'CWE-78': 'OS Command Injection',
  'CWE-77': 'Command Injection',
  'CWE-88': 'Argument Injection',
  'CWE-22': 'Path Traversal',
  'CWE-23': 'Relative Path Traversal',
  'CWE-35': 'Path Traversal',
  'CWE-98': 'PHP Remote File Inclusion',
  'CWE-502': 'Deserialization of Untrusted Data',
  'CWE-918': 'Server-Side Request Forgery (SSRF)',
  'CWE-406': 'Network Resource Exhaustion',
  'CWE-611': 'XML External Entity (XXE)',
  'CWE-827': 'Improper Control of Document Type Definition',
  'CWE-284': 'Improper Access Control',
  'CWE-639': 'Authorization Bypass Through User-Controlled Key (IDOR)',
  'CWE-285': 'Improper Authorization',
  'CWE-601': 'Open Redirect',
  'CWE-94': 'Code Injection',
  'CWE-74': 'Injection',
  'CWE-917': 'Expression Language Injection',
  'CWE-1336': 'Server-Side Template Injection',
  'CWE-347': 'Improper Verification of Cryptographic Signature',
  'CWE-327': 'Use of a Broken or Risky Cryptographic Algorithm',
  'CWE-345': 'Insufficient Verification of Data Authenticity',
  'CWE-352': 'Cross-Site Request Forgery (CSRF)',
  'CWE-434': 'Unrestricted Upload of File with Dangerous Type',
  'CWE-436': 'Interpretation Conflict',
  'CWE-943': 'Improper Neutralization of Special Elements in Data Query Logic (NoSQL Injection)',
  'CWE-90': 'LDAP Injection',
  'CWE-643': 'XPath Injection',
  'CWE-120': 'Classic Buffer Overflow',
  'CWE-121': 'Stack-based Buffer Overflow',
  'CWE-122': 'Heap-based Buffer Overflow',
  'CWE-787': 'Out-of-bounds Write',
  'CWE-521': 'Weak Password Requirements',
  'CWE-522': 'Insufficiently Protected Credentials',
  'CWE-798': 'Use of Hard-coded Credentials',
  'CWE-200': 'Exposure of Sensitive Information',
  'CWE-209': 'Generation of Error Message Containing Sensitive Information',
  'CWE-538': 'Insertion of Sensitive Information into Externally-Accessible File',
  'CWE-598': 'Use of GET Request Method With Sensitive Query Strings',
  'CWE-362': 'Race Condition',
  'CWE-367': 'Time-of-check Time-of-use (TOCTOU) Race Condition',
  'CWE-370': 'Missing Check for Certificate Revocation',
  'CWE-310': 'Cryptographic Issues',
  'CWE-326': 'Inadequate Encryption Strength',
  'CWE-328': 'Use of Weak Hash',
  'CWE-444': 'Inconsistent Interpretation of HTTP Requests (HTTP Request Smuggling)',
  'CWE-644': 'Improper Neutralization of HTTP Headers (Host Header Injection)',
  'CWE-93': 'CRLF Injection',
  'CWE-113': 'HTTP Response Splitting',
  'CWE-117': 'Log Injection',
  'CWE-525': 'Web Browser Cache Poisoning',
  'CWE-915': 'Improperly Controlled Modification of Dynamically-Determined Object Attributes',
  'CWE-1321': 'Prototype Pollution',
  'CWE-1021': 'Improper Restriction of Rendered UI Layers (Clickjacking)',
  'CWE-384': 'Session Fixation',
  'CWE-613': 'Insufficient Session Expiration',
  'CWE-650': 'Trusting HTTP Permission Methods on the Server Side',
  'CWE-400': 'Uncontrolled Resource Consumption',
  'CWE-1333': 'Inefficient Regular Expression Complexity (ReDoS)',
  'CWE-287': 'Improper Authentication',
  'CWE-602': 'Client-Side Enforcement of Server-Side Security',
  'CWE-862': 'Missing Authorization',
  'CWE-863': 'Incorrect Authorization',
}

export function cweName(cwe) {
  return CWE_NAMES[cwe] || cwe || 'Unknown weakness'
}

/** Human-readable product label from a CPE vendor:product string. */
export function productLabel(product) {
  const parts = String(product || '').split(':').filter(Boolean)
  if (!parts.length) return ''
  return parts
    .map(p => p.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()))
    .join(' ')
}

/** Short display name for a CVE (used in titles, descriptions and OG cards). */
export function cveDisplayName(cve) {
  if (!cve) return 'Vulnerability'
  const kevName = cve.kev?.vulnerability_name
  if (kevName) return String(kevName).trim()
  const nucleiName = cve.nuclei?.name
  if (nucleiName && !/^CVE-\d{4}-\d{4,}$/i.test(nucleiName)) return String(nucleiName).trim()
  const product = cve.products?.[0]
  if (product) return productLabel(product)
  const cwe = (cve.cwes || []).find(c => c && !c.startsWith('NVD-'))
  if (cwe) return cweName(cwe)
  return 'Vulnerability'
}

/** Compact version-range label for one affected CPE record. */
export function formatAffectedRange(record) {
  if (!record) return ''
  const r = record.range || {}
  const base = record.version || ''
  if (r.from || r.fromExclusive || r.to || r.toExclusive) {
    const parts = []
    if (r.from) parts.push(`>= ${r.from}`)
    if (r.fromExclusive) parts.push(`> ${r.fromExclusive}`)
    if (r.to) parts.push(`<= ${r.to}`)
    if (r.toExclusive) parts.push(`< ${r.toExclusive}`)
    return parts.join(', ')
  }
  return base || 'all versions'
}

/** Group affected CPE records into product → version ranges. */
export function groupAffected(cve) {
  const groups = new Map()
  for (const rec of cve?.affected || []) {
    if (!rec || rec.vulnerable === false) continue
    const key = `${rec.vendor}:${rec.product}`
    if (!groups.has(key)) groups.set(key, { vendor: rec.vendor, product: rec.product, ranges: [] })
    const label = formatAffectedRange(rec)
    const entry = groups.get(key)
    if (label && !entry.ranges.includes(label)) entry.ranges.push(label)
  }
  return [...groups.values()]
}

function fmtDate(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function pct(value) {
  const n = Number(value)
  return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : null
}

/**
 * Data-backed FAQ entries for a CVE. Only questions whose answers are backed
 * by the snapshot are produced, so no generic filler is emitted.
 */
export function buildCveFaq(cve, buildDate) {
  if (!cve) return []
  const id = cve.cve_id
  const faqs = []
  const epssPct = pct(cve.epss?.score)

  if (cve.kev) {
    const added = fmtDate(cve.kev.date_added)
    const due = fmtDate(cve.kev.due_date)
    const bits = [
      `Yes. ${id} is listed in CISA's Known Exploited Vulnerabilities (KEV) catalog`,
      added ? ` (added ${added}${due ? `, remediation due ${due}` : ''})` : '',
      '.',
      cve.kev.known_ransomware_campaign_use ? ' CISA marks it as known to be used in ransomware campaigns.' : '',
      cve.kev.required_action ? ` Required action: ${cve.kev.required_action}` : '',
    ]
    faqs.push({ q: `Is ${id} exploited in the wild?`, a: bits.join('') })
  } else if (epssPct) {
    const date = fmtDate(buildDate)
    faqs.push({
      q: `Is ${id} exploited in the wild?`,
      a: `${id} is not listed in CISA's Known Exploited Vulnerabilities catalog${date ? ` as of ${date}` : ''}. FIRST EPSS estimates a ${epssPct} chance of exploitation activity in the next 30 days${cve.epss?.percentile != null ? ` (percentile ${(Number(cve.epss.percentile) * 100).toFixed(1)})` : ''}.`,
    })
  }

  if (cve.best_cvss?.score != null) {
    const b = cve.best_cvss
    const risk = cve.risk
    faqs.push({
      q: `What is the CVSS score of ${id}?`,
      a: `${id} has a CVSS ${b.version || ''} base score of ${Number(b.score).toFixed(1)} (${b.severity || 'Unknown'})${b.vector_string ? `, vector ${b.vector_string}` : ''}.${risk ? ` CVEon's contextual risk score is ${risk.score}/100 (${risk.level}, priority ${risk.priority}).` : ''}`,
    })
  }

  const affected = groupAffected(cve)
  if (affected.length > 0) {
    const list = affected
      .slice(0, 5)
      .map(a => `${a.vendor} ${a.product}${a.ranges.length ? ` (${a.ranges.slice(0, 2).join('; ')})` : ''}`)
      .join('; ')
    faqs.push({
      q: `Which products are affected by ${id}?`,
      a: `The affected configuration includes: ${list}${affected.length > 5 ? `, and ${affected.length - 5} more product${affected.length - 5 === 1 ? '' : 's'}` : ''}. Check the vendor advisory and the NVD record for the complete CPE range.`,
    })
  }

  if (cve.nuclei?.name) {
    faqs.push({
      q: `Is there a detection template for ${id}?`,
      a: `Yes. ProjectDiscovery's Nuclei template "${cve.nuclei.name}" (${cve.nuclei.severity || 'unknown'} severity) is indexed for this CVE. CVEon also statically verifies the detection steps in the exploitation guide — no command is executed against a target.`,
    })
  } else {
    faqs.push({
      q: `Is there a detection template for ${id}?`,
      a: `No CVE-specific ProjectDiscovery Nuclei template is indexed for ${id}. Detection steps in CVEon are class-level checks derived from the CWE and affected product, labelled Static or Class-level; verify them against your own environment before use.`,
    })
  }

  const fixSource = cve.kev?.required_action
    || (Array.isArray(cve.mitigations) && cve.mitigations[0])
  if (fixSource) {
    faqs.push({
      q: `How do I fix ${id}?`,
      a: `${fixSource} Apply the vendor patch or documented mitigation for every affected product listed above, then verify with the detection steps.`,
    })
  } else if (cve.best_cvss) {
    faqs.push({
      q: `How do I fix ${id}?`,
      a: `Apply the vendor patch or documented workaround for the affected products listed above as soon as possible, then verify remediation with the detection steps. See the remediation section for class-specific mitigations.`,
    })
  }

  return faqs
}

/** Build the list of related CVEs from a snapshot index. */
export function pickRelatedCves(cve, allCves, limit = 8) {
  if (!cve || !allCves) return []
  const ownCwes = new Set((cve.cwes || []).filter(c => c && !c.startsWith('NVD-')))
  const ownProducts = new Set((cve.products || []).map(p => String(p).split(':').slice(0, 2).join(':')))
  const scored = []
  for (const other of allCves) {
    if (!other || other.cve_id === cve.cve_id) continue
    let score = 0
    const otherCwes = other.cwes || []
    for (const c of otherCwes) {
      if (ownCwes.has(c)) score += 3
    }
    const otherProducts = other.products || []
    for (const p of otherProducts) {
      if (ownProducts.has(String(p).split(':').slice(0, 2).join(':'))) {
        score += 4
        break
      }
    }
    if (score === 0) continue
    if (other.kev) score += 2
    if (other.best_cvss?.score >= 9) score += 1
    scored.push({ cve: other, score })
  }
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const sa = a.cve.best_cvss?.score || 0
    const sb = b.cve.best_cvss?.score || 0
    if (sb !== sa) return sb - sa
    return String(a.cve.cve_id).localeCompare(String(b.cve.cve_id))
  })
  return scored.slice(0, limit).map(({ cve: other }) => ({
    cveId: other.cve_id,
    name: cveDisplayName(other),
    score: other.best_cvss?.score ?? null,
    severity: other.best_cvss?.severity || null,
    kev: Boolean(other.kev),
  }))
}
