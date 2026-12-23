/**
 * Format a date string to a human-readable locale string.
 */
export function formatDate(str) {
  if (!str) return '—'
  try {
    return new Date(str).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
    })
  } catch {
    return str
  }
}

/**
 * Plain-text severity label for API payloads.
 */
export function severityLabel(score) {
  const n = parseFloat(score)
  if (Number.isNaN(n)) return 'Unknown'
  if (n >= 9.0) return 'Critical'
  if (n >= 7.0) return 'High'
  if (n >= 4.0) return 'Medium'
  return 'Low'
}

/**
 * Return severity label and Tailwind color classes based on CVSS score.
 */
export function getSeverity(score) {
  const n = parseFloat(score)
  if (isNaN(n)) return { label: 'Unknown', bg: 'bg-gray-700/40', text: 'text-gray-400', border: 'border-gray-600', bar: '#8b949e' }
  if (n >= 9.0) return { label: 'Critical', bg: 'bg-red-500/15',    text: 'text-red-400',    border: 'border-red-500/40',    bar: '#f85149' }
  if (n >= 7.0) return { label: 'High',     bg: 'bg-orange-500/15', text: 'text-orange-400', border: 'border-orange-500/40', bar: '#db6d28' }
  if (n >= 4.0) return { label: 'Medium',   bg: 'bg-yellow-500/15', text: 'text-yellow-400', border: 'border-yellow-500/40', bar: '#d29922' }
  return        { label: 'Low',      bg: 'bg-green-500/15',  text: 'text-green-400',  border: 'border-green-500/40',  bar: '#3fb950' }
}

/**
 * Clamp CVSS to a 0-100 percentage value for progress bars.
 */
export function cvssPercent(score) {
  const n = parseFloat(score)
  if (isNaN(n)) return 0
  return Math.min(n * 10, 100)
}

/**
 * Compact relative time for feed timestamps: "just now", "5m ago", "3h ago", "2d ago".
 */
export function timeAgo(dateStr) {
  if (!dateStr) return ''
  const diff = Date.now() - new Date(dateStr).getTime()
  if (isNaN(diff)) return ''
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/**
 * Solid background for compact score chips ("CRITICAL" style labels).
 * Distinct from getSeverity(), which returns the translucent badge palette.
 */
export function severitySolidBg(severity) {
  switch (String(severity || '').toUpperCase()) {
    case 'CRITICAL': return 'bg-red-500'
    case 'HIGH':     return 'bg-orange-500'
    case 'MEDIUM':   return 'bg-yellow-500'
    case 'LOW':      return 'bg-green-500'
    default:         return 'bg-gray-500'
  }
}
