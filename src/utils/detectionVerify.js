/**
 * Verify a guide command as detection code for a specific CVE.
 *
 * Two levels of evidence, neither of which executes anything:
 *  - "template": ProjectDiscovery ships a Nuclei template for this CVE and the
 *    step runs that template (or names its path). The template's identity is
 *    checked against the CVE.
 *  - "static": the text is well formed, safe, and names this CVE's product or
 *    CVE id, but there is no known template for it.
 *
 * A step that is only a class-level detector (generic SQLi, generic curl probe)
 * is reported as "class-only" — never as verified for the CVE.
 */

export const VERDICT_META = {
  template: {
    key: 'template',
    label: 'Verified against the Nuclei template for this CVE',
    short: 'Template',
    tone: 'blue',
  },
  static: {
    key: 'static',
    label: 'Static checks passed, no Nuclei template',
    short: 'Static',
    tone: 'green',
  },
  'class-only': {
    key: 'class-only',
    label: 'Class-level only — not specific to this CVE',
    short: 'Class-level',
    tone: 'gray',
  },
  failed: {
    key: 'failed',
    label: 'Failed a syntax, safety or identity check',
    short: 'Failed',
    tone: 'red',
  },
}

const KNOWN_TOOLS = new Set([
  'curl', 'wget', 'nuclei', 'nmap', 'sqlmap', 'ghauri', 'dalfox', 'kxss',
  'interactsh-client', 'dig', 'nslookup', 'host', 'whois', 'openssl',
  'python', 'python2', 'python3', 'node', 'npm', 'npx', 'php', 'ruby',
  'java', 'go', 'git', 'docker', 'msfconsole', 'msfvenom', 'searchsploit',
  'ffuf', 'wfuzz', 'gobuster', 'feroxbuster', 'dirb', 'nikto', 'whatweb',
  'subfinder', 'amass', 'httpx', 'gau', 'waybackurls', 'qsreplace',
  'jwt_tool.py', 'hashcat', 'hydra', 'ldapsearch', 'smbclient', 'openssl',
  'echo', 'printf', 'cat', 'grep', 'sed', 'awk', 'head', 'tail', 'sort',
  'uniq', 'cut', 'xargs', 'find', 'bash', 'sh', 'nc', 'socat', 'ssh',
  'seq', 'tee', 'base64', 'xxd', 'strings', 'dig', 'gdb', 'r2',
])

const SHELL_KEYWORDS = new Set([
  'for', 'while', 'until', 'if', 'then', 'elif', 'else', 'fi', 'do',
  'done', 'case', 'esac', 'function', 'export', 'set', 'source',
  'echo', 'wait',
])

/** Actions that are not passive detection and must not be labelled as such. */
const UNSAFE_PATTERNS = [
  { re: /\brm\s+-rf\s+\//, why: 'destructive filesystem command' },
  { re: /\bmkfs(?:\.\w+)?\b/, why: 'filesystem format command' },
  { re: /\bdd\s+if=/, why: 'raw disk write' },
  { re: /\bshutdown\b|\breboot\b/, why: 'host shutdown' },
  { re: /--os-shell\b|--os-pwn\b/, why: 'interactive exploit shell (not detection)' },
  { re: /--dump-all\b|--dump\b/, why: 'bulk data dump (not detection)' },
  { re: /--passwords\b|--hashes\b/, why: 'credential dumping (not detection)' },
  { re: /(?:^|[\s;&|])(?:ba|z)?sh\s+-i\b/, why: 'spawns an interactive shell' },
]

/** Probe tokens that indicate the behaviour described by a signal. */
const SIGNAL_PROBES = {
  version: /\bversion\b|--version|-version|x-powered-by|server:|banner|fingerprint|response header/i,
  callback: /interactsh|oast|collaborator|burp|callback|attacker_ip|interacts_url|dns|jndi|ldap/i,
  'file-read': /\.\.\/|%2e%2e|file:\/\/|\/etc\/passwd|win\.ini|xxe|entity|doctype/i,
  ssrf: /url=|127\.0\.0\.1|169\.254\.169\.254|gopher:\/\/|attacker_ip|metadata/i,
  sql: /sqlmap|union|sleep\(|benchmark\(|or 1=1|--dbs|--batch/i,
  xss: /alert\(|<script|<svg|onerror|prompt\(|probe/i,
  command: /jndi|ldap|sleep|popen|system\(|whoami|\bid\b|expression|ognl/i,
  auth: /cookie|authorization|token|user[_-]?id|\/api\/|role/i,
  redirect: /redirect|location:|url=|return[_-]?url/i,
  disclosure: /\.git|\.env|actuator|swagger|backup|server-status|listing/i,
}

/**
 * Find the first unbalanced quote, honouring escapes and shell single quotes.
 * @returns {"'"|'"'|null}
 */
export function unbalancedQuote(text) {
  let quote = null
  let escaped = false
  for (const ch of text) {
    if (escaped) {
      escaped = false
      continue
    }
    if (quote === "'") {
      if (ch === "'") quote = null
      continue
    }
    if (ch === '\\') {
      escaped = true
      continue
    }
    if (quote === '"') {
      if (ch === '"') quote = null
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
  }
  return quote
}

function firstToken(line) {
  let rest = line.trim()
  while (/^[A-Za-z_][A-Za-z0-9_]*=/.test(rest)) {
    rest = rest.replace(/^[A-Za-z_][A-Za-z0-9_]*=\S*\s*/, '')
  }
  while (/^(?:sudo|env|time|nice|nohup)\s+/.test(rest)) {
    rest = rest.replace(/^(?:sudo|env|time|nice|nohup)\s+/, '')
  }
  return (rest.match(/^[^\s;|&<>()]+/) || [''])[0]
}

function mentions(text, token) {
  if (!token) return false
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text)
}

function hasPlaceholder(text) {
  return /\[[A-Z][A-Z0-9_]{1,39}\]/.test(text)
}

function check(id, label, status, detail) {
  return { id, label, status, detail }
}

/**
 * Verify one command.
 *
 * @param {string} code - the substituted command text
 * @param {{spec: object, template?: object|null}} options
 * @returns {{verdict: 'template'|'static'|'class-only'|'failed', checks: Array, reasons: string[]}}
 */
export function verifyDetection(code, { spec, template = null } = {}) {
  const text = String(code || '').trim()
  const lower = text.toLowerCase()
  const cveId = spec?.cveId || null
  const templateForCve = template && cveId && template.id === cveId ? template : null
  const checks = []

  if (!text) {
    return {
      verdict: 'failed',
      checks: [check('empty', 'Command is not empty', 'fail', 'There is no code to check.')],
      reasons: ['There is no code to check.'],
    }
  }

  // ── Syntax ────────────────────────────────────────────────────────────────
  const quote = unbalancedQuote(text)
  checks.push(check(
    'syntax',
    'Quotes are balanced',
    quote ? 'fail' : 'pass',
    quote
      ? `Unclosed ${quote === "'" ? 'single' : 'double'} quote — the shell will wait for it.`
      : 'The shell will not wait for a closing quote.',
  ))

  // ── Safety ───────────────────────────────────────────────────────────────
  // Shebang lines are file headers, not shell invocations.
  const safetyText = text
    .split('\n')
    .filter(line => !line.trim().startsWith('#!'))
    .join('\n')
  const unsafe = UNSAFE_PATTERNS.find(p => p.re.test(safetyText))
  checks.push(check(
    'safety',
    'Passive detection only',
    unsafe ? 'fail' : 'pass',
    unsafe ? `Contains a ${unsafe.why}.` : 'No destructive or dump-style flag found.',
  ))

  // ── Command shape ────────────────────────────────────────────────────────
  if (!/^<|^\s*(?:https?:\/\/)/i.test(text)) {
    const token = firstToken(text).replace(/^[('"]+/, '')
    const base = token.split(/[\\/]/).pop().toLowerCase()
    const known = KNOWN_TOOLS.has(base) || SHELL_KEYWORDS.has(base) ||
      token.startsWith('./') || token.startsWith('/')
    checks.push(check(
      'tool',
      'Recognized command or tool',
      known ? 'pass' : 'warn',
      known
        ? `Recognized “${base}”.`
        : `“${token || 'unknown'}” is not in the known detection tool list; check the spelling.`,
    ))
  }

  checks.push(check(
    'placeholders',
    'No unfilled placeholders',
    hasPlaceholder(text) ? 'warn' : 'pass',
    hasPlaceholder(text)
      ? 'Replace [PLACEHOLDER] values in the panel above before running.'
      : 'All values are filled in.',
  ))

  // ── Identity: does the command talk about this CVE/product? ──────────────
  const tokenHit = (spec?.productTokens || []).find(t => mentions(lower, t)) || null
  checks.push(check(
    'product',
    'Names the affected product or vendor',
    tokenHit ? 'pass' : 'warn',
    tokenHit
      ? `Mentions “${tokenHit}” from this CVE's affected products.`
      : 'No affected vendor/product name found in the command.',
  ))

  const cveMention = cveId ? mentions(text, cveId) : false
  checks.push(check(
    'cve-id',
    'References this CVE id',
    cveMention ? 'pass' : 'warn',
    cveMention
      ? `Mentions ${cveId}.`
      : `Does not mention ${cveId || 'the CVE id'}.`,
  ))

  // ── Signal: does it contain a probe for an expected observable? ─────────
  const signalIds = (spec?.signals || []).map(s => s.id)
  const signalHit = signalIds.find(id => SIGNAL_PROBES[id]?.test(text)) || null
  checks.push(check(
    'signal',
    'Contains a probe for an expected signal',
    signalHit ? 'pass' : 'warn',
    signalHit
      ? `Looks for the “${signalHit}” signal from the CVE description.`
      : 'No known probe pattern for the expected signals.',
  ))

  // ── Template identity ───────────────────────────────────────────────────
  if (templateForCve) {
    checks.push(check(
      'template-exists',
      'Nuclei template exists for this CVE',
      'pass',
      `${templateForCve.name} (${templateForCve.severity}) — ${templateForCve.path}`,
    ))
    checks.push(check(
      'template-id',
      'Template id matches the CVE',
      templateForCve.id === cveId ? 'pass' : 'fail',
      `Template id ${templateForCve.id} vs CVE ${cveId}.`,
    ))

    const mentionsPath = lower.includes(templateForCve.path.toLowerCase())
    const runsById = /\bnuclei\b/.test(lower) && new RegExp(`\\bid\\s+${cveId}`, 'i').test(text)
    const usesTemplate = mentionsPath || runsById
    checks.push(check(
      'template-used',
      'Step runs the CVE template',
      usesTemplate ? 'pass' : 'warn',
      usesTemplate
        ? 'The command invokes this CVE\'s template.'
        : 'The template exists, but this step does not run it.',
    ))
  } else if (template) {
    checks.push(check(
      'template-id',
      'Template id matches the CVE',
      'fail',
      `Template ${template.id} does not match ${cveId}.`,
    ))
  }

  // ── Verdict ────────────────────────────────────────────────────────────
  const failed = checks.some(c => c.status === 'fail')
  const templateOk = templateForCve &&
    checks.find(c => c.id === 'template-id')?.status === 'pass' &&
    checks.find(c => c.id === 'template-used')?.status === 'pass'

  let verdict
  if (failed) verdict = 'failed'
  else if (templateOk) verdict = 'template'
  else if (tokenHit || cveMention) verdict = 'static'
  else verdict = 'class-only'

  const reasons = checks
    .filter(c => c.status === 'fail' || c.status === 'warn')
    .map(c => c.detail)

  return { verdict, checks, reasons }
}

/**
 * Summarize verdicts for a tab, for the panel above the steps.
 * @param {Array<{verdict: string}>} results
 */
export function summarizeVerdicts(results) {
  const counts = { template: 0, static: 0, 'class-only': 0, failed: 0 }
  let total = 0
  for (const result of results || []) {
    if (!result?.verdict) continue
    total += 1
    if (counts[result.verdict] !== undefined) counts[result.verdict] += 1
  }
  return { total, counts }
}
