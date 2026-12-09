/**
 * Single source of truth for P1–P4 colours.
 *
 * Batch, Compare and the risk gauge all render the same risk priority; keeping
 * the palette here stops the three copies from drifting apart.
 */
export const PRIORITY_STYLES = {
  P1: { text: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', ring: '#f85149' },
  P2: { text: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/30', ring: '#db6d28' },
  P3: { text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', ring: '#d29922' },
  P4: { text: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', ring: '#3fb950' },
}

export function priorityStyle(priority) {
  return PRIORITY_STYLES[priority] || PRIORITY_STYLES.P4
}

export const PRIORITY_RINGS = Object.fromEntries(
  Object.entries(PRIORITY_STYLES).map(([key, value]) => [key, value.ring])
)
