/**
 * Placeholder detection and substitution for guide commands.
 *
 * Guide commands contain bracketed placeholders such as [TARGET_URL],
 * [ATTACKER_IP] or [JWT_TOKEN]. This module finds every placeholder used
 * across a guide's steps and substitutes user-supplied values into the
 * command text before it is rendered/copied. Values are never persisted —
 * they live only in component state, matching the project's no-storage
 * privacy model.
 */

const TOKEN_RE = /\[([A-Z][A-Z0-9_]{1,39})\]/g

/**
 * Bracketed uppercase tokens that are literal command/log text, not
 * placeholders the user should fill (e.g. a forged log line "[OK] admin login").
 */
const IGNORED = new Set(['OK'])

/**
 * Metadata for the placeholders that appear most often, so the fill panel
 * can show a human label and a realistic example. Any placeholder not listed
 * here still works — it just falls back to a generic input.
 */
export const PLACEHOLDER_DEFS = {
  TARGET_URL:        { label: 'Target URL',        example: 'http://10.10.10.5:8080/app' },
  TARGET:            { label: 'Target URL',        example: 'http://10.10.10.5:8080/app' },
  TARGET_HOST:       { label: 'Target host',       example: '10.10.10.5' },
  REAL_HOST:         { label: 'Target host',       example: '10.10.10.5' },
  TRUSTED_TARGET_HOST: { label: 'Target host',     example: '10.10.10.5' },
  ATTACKER_IP:       { label: 'Attacker IP',       example: '10.10.10.100' },
  BURP_COLLAB:       { label: 'Burp Collaborator', example: 'abc123.oastify.com' },
  INTERACTSH_URL:    { label: 'interactsh server', example: 'xyz.oast.pro' },
  COOKIE:            { label: 'Session cookie',    example: 'session=abc123' },
  YOUR_COOKIE:       { label: 'Session cookie',    example: 'session=abc123' },
  COOKIE_VALUE:      { label: 'Cookie value',      example: 'abc123' },
  JWT_TOKEN:         { label: 'JWT token',         example: 'eyJhbGciOi...' },
  AUTHZ:             { label: 'Authz endpoint',    example: 'https://lab.local/oauth/authorize' },
  PASSWORD:          { label: 'Password',          example: 'labpassword' },
  VERSION:           { label: 'Software version',  example: '2.14.1' },
  MODULE:            { label: 'Metasploit module', example: 'exploit/multi/http/log4shell_header_injection' },
  ID:                { label: 'Resource ID',       example: 'i-0abc123def456' },
}

/**
 * Collect every distinct placeholder name used in a guide's step commands.
 * @param {Array<Array<{cmd?: string}>>} stepGroups - detect/exploit/mitigate arrays
 * @returns {string[]} sorted unique placeholder names
 */
export function collectPlaceholders(stepGroups) {
  const found = new Set()
  for (const steps of stepGroups || []) {
    for (const step of steps || []) {
      if (!step?.cmd) continue
      for (const m of step.cmd.matchAll(TOKEN_RE)) {
        if (!IGNORED.has(m[1])) found.add(m[1])
      }
    }
  }
  return [...found].sort()
}

/**
 * Replace known placeholders in a command string with user values.
 * Unfilled placeholders are left untouched so the user can still see them.
 * @param {string} code
 * @param {Record<string,string>} values - map of placeholder name → value
 */
export function substitutePlaceholders(code, values) {
  if (!code) return code
  return code.replace(TOKEN_RE, (full, name) => {
    if (IGNORED.has(name)) return full
    const v = values?.[name]
    return (v && v.trim()) ? v.trim() : full
  })
}

/**
 * Count how many of the given placeholders have a non-empty value.
 */
export function countFilled(names, values) {
  const filled = (names || []).filter(n => values?.[n] && values[n].trim()).length
  return { filled, total: (names || []).length }
}

/**
 * True if the command string still contains at least one unfilled placeholder.
 */
export function hasUnfilled(code, values) {
  if (!code) return false
  let m
  TOKEN_RE.lastIndex = 0
  while ((m = TOKEN_RE.exec(code)) !== null) {
    const v = values?.[m[1]]
    if (!v || !v.trim()) return true
  }
  return false
}
