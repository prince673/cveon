/**
 * Classify a guide "command" by what the user should actually do with it.
 *
 * Some guide steps are not shell commands at all:
 *  - 'url'  — a browser URL that carries a payload (e.g. reflected XSS probe);
 *             the right action is to open it in a browser, not paste it in a shell.
 *  - 'html' — an HTML/XML/JS fragment (XSS payload, XXE document, CSRF PoC page)
 *             that must be injected into a parameter or hosted as a file.
 *  - 'shell'— a real terminal command (curl, sqlmap, nmap, ...).
 *
 * Detection runs on the substituted text so values already filled in the
 * placeholder panel are taken into account.
 */

const URL_START_RE = /^(?:https?:\/\/|\[(?:TARGET_URL|TARGET)\])/i
const HTML_START_RE = /^<(?:!--|script|img|svg|iframe|html|body|form|!DOCTYPE)/i

export function detectCommandType(code) {
  const c = (code || '').trim()
  if (!c) return 'shell'
  if (HTML_START_RE.test(c)) return 'html'
  if (URL_START_RE.test(c)) return 'url'
  return 'shell'
}

/**
 * True when the (substituted) string is safe to hand to window.open —
 * i.e. it looks like an absolute http(s) URL.
 */
export function isOpenableUrl(code) {
  const c = (code || '').trim()
  return /^https?:\/\/\S+$/i.test(c)
}
