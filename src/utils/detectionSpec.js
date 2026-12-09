/**
 * Build a machine-readable "what should a detection for this CVE observe"
 * spec from the CVE record and, when available, its Nuclei template.
 *
 * This is derived, not hand-authored: every field can be traced back to the
 * CVE description, CWE list, affected CPEs or the template metadata. It is
 * what the static checks compare a guide command against.
 */

/**
 * Observable behaviours keyed by words that actually appear in CVE text.
 * Order matters: the first matching rule wins for the primary signal, and a
 * version/fingerprint signal is always considered for affected components.
 */
const SIGNAL_RULES = [
  {
    id: 'callback',
    test: /\b(?:jndi|ldap|rmi|interactsh|oast|collaborator|callback|dns)\b/i,
    label: 'Out-of-band callback',
    how: 'send the probe to a host you control and wait for a DNS/HTTP interaction',
    expect: 'a callback arrives only from a vulnerable instance',
  },
  {
    id: 'file-read',
    test: /\b(?:xxe|xml external entit|file read|path traversal|directory traversal|local file inclusion|lfi|arbitrary file)\b/i,
    label: 'File content disclosure',
    how: 'request the vulnerable endpoint or entity and look for a known file marker',
    expect: 'the response contains the marker from a file the app should not serve',
  },
  {
    id: 'ssrf',
    test: /\b(?:ssrf|server-side request forgery|server side request forgery)\b/i,
    label: 'Server-side request',
    how: 'point the parameter at your collaborator or an internal-only URL',
    expect: 'the server fetches the URL you supplied',
  },
  {
    id: 'sql',
    test: /\b(?:sql injection|sqli|blind sql|union select)\b/i,
    label: 'SQL response difference',
    how: 'compare a true and a false condition (error, boolean or time based)',
    expect: 'responses differ only when the injected condition changes',
  },
  {
    id: 'xss',
    test: /\b(?:cross-site scripting|xss|script injection)\b/i,
    label: 'Reflected/executed script',
    how: 'send a unique probe string and check whether it returns unescaped',
    expect: 'the probe reflects unescaped or executes in the browser context',
  },
  {
    id: 'command',
    test: /\b(?:command injection|code injection|remote code execution|rce|deseriali[sz]ation|expression language|ognl|template injection|ssti)\b/i,
    label: 'Command/expression execution',
    how: 'request an output or callback that only executes on the server',
    expect: 'the output or callback proves server-side execution',
  },
  {
    id: 'auth',
    test: /\b(?:authentication bypass|authorization bypass|access control|privilege escalation|improper authorization|missing authorization|idor)\b/i,
    label: 'Authorization difference',
    how: 'repeat the request as an unprivileged or unauthenticated user',
    expect: 'the protected resource is returned without the required role',
  },
  {
    id: 'redirect',
    test: /\b(?:open redirect|url redirect|redirect)\b/i,
    label: 'Redirect target',
    how: 'supply an external URL and inspect the Location header',
    expect: 'the response redirects to the external host you supplied',
  },
  {
    id: 'disclosure',
    test: /\b(?:information disclosure|information leak|exposure of|sensitive information|directory listing)\b/i,
    label: 'Exposed data',
    how: 'request the affected path and look for data the app should not expose',
    expect: 'the response contains sensitive data or a directory listing',
  },
]

/** Always useful for a product CVE: identify the affected version first. */
const VERSION_SIGNAL = {
  id: 'version',
  label: 'Version fingerprint',
  how: 'read the product version from headers, banners or a known endpoint and compare it with the affected range',
  expect: 'the observed version falls inside the affected range (patched versions are out of range)',
}

const GENERIC_TOKENS = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'via', 'allows',
  'remote', 'attacker', 'users', 'user', 'version', 'versions', 'before',
  'prior', 'through', 'software', 'server', 'application', 'all', 'other',
])

/** Product/vendor tokens used to check that a command talks about this CVE. */
export function productTokens(cve) {
  const tokens = new Set()
  const add = value => {
    const token = String(value || '').toLowerCase().trim()
    if (token.length < 3 || token.length > 40) return
    if (GENERIC_TOKENS.has(token)) return
    if (!/^[a-z0-9][a-z0-9._+-]*$/.test(token)) return
    tokens.add(token)
  }

  for (const product of cve?.products || []) {
    const raw = String(product)
    let vendor
    let name

    if (raw.startsWith('cpe:2.3:')) {
      const parts = raw.split(':')
      vendor = parts[3]
      name = parts[4]
    } else if (raw.startsWith('cpe:/')) {
      const parts = raw.split(':')
      vendor = parts[2]
      name = parts[3]
    } else {
      const parts = raw.split(':')
      vendor = parts[parts.length - 2]
      name = parts[parts.length - 1]
    }

    add(vendor)
    add(name)
    // "log4j-core" should match a probe that mentions "log4j".
    if (name && name.includes('-')) add(name.split('-')[0])
    if (name && name.includes('_')) add(name.split('_')[0])
  }

  for (const item of cve?.affected || []) {
    add(item.vendor)
    add(item.product)
    if (item.product && item.product.includes('-')) add(item.product.split('-')[0])
    if (item.product && item.product.includes('_')) add(item.product.split('_')[0])
  }

  return [...tokens].sort()
}

/**
 * @param {{cveId?: string, products?: string[], affected?: Array, description?: string, cwes?: string[]}} cve
 * @param {{name?: string, severity?: string, path?: string} | null} template
 */
export function buildDetectionSpec(cve, template = null) {
  const text = [
    cve?.description || '',
    ...(cve?.cwes || []),
    template?.name || '',
  ].join(' ')

  const signals = []
  for (const rule of SIGNAL_RULES) {
    if (rule.test.test(text)) {
      signals.push({
        id: rule.id,
        label: rule.label,
        how: rule.how,
        expect: rule.expect,
        source: 'CVE text/template',
      })
      if (signals.length === 2) break
    }
  }

  const affected = cve?.affected || []
  const hasVersionRange = affected.some(
    a => a.range && (a.range.from || a.range.to || a.range.fromExclusive || a.range.toExclusive),
  )
  // Version/fingerprint first: it is the check that separates vulnerable from
  // patched, and it is always relevant when we know an affected component.
  if (affected.length || cve?.products?.length) {
    signals.unshift({ ...VERSION_SIGNAL, source: hasVersionRange ? 'CPE range' : 'CVE product' })
  }

  return {
    cveId: String(cve?.cveId || '').toUpperCase() || null,
    products: cve?.products || [],
    affected,
    hasVersionRange,
    productTokens: productTokens(cve),
    signals,
    template: template
      ? { id: template.id, name: template.name, severity: template.severity, path: template.path, url: template.url }
      : null,
    expected: signals.map(s => s.expect),
  }
}
