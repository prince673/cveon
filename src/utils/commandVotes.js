/**
 * Local "mark as correct" votes for guide commands.
 *
 * Each command block has a star. Clicking it records the user's vote that the
 * command is correct; clicking again removes it. Votes are keyed by a stable
 * hash of the command template (not the substituted text), so filling in
 * [PLACEHOLDER] values does not move a vote to a different command.
 *
 * The only thing written is a set of opaque command hashes in one
 * localStorage entry — never the command text, the target, values or any
 * identifier. CVEon still has no backend: votes stay in this browser and are
 * never sent anywhere, so they cannot be aggregated across visitors.
 */

const STORAGE_KEY = 'cveon:command-votes:v1'

/** In-memory mirror, so a blocked/absent localStorage still works per page view. */
let cache = null

/** djb2 — short, stable, non-reversible key for a command string. */
export function voteKey(code) {
  const normalized = (code || '').trim().replace(/\s+/g, ' ')
  let h = 5381
  for (let i = 0; i < normalized.length; i++) {
    h = ((h << 5) + h + normalized.charCodeAt(i)) | 0
  }
  return (h >>> 0).toString(36)
}

function readStore() {
  if (cache) return cache
  cache = {}
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') cache = parsed
    }
  } catch {
    // Storage disabled (private mode, quota) — keep the in-memory copy.
  }
  return cache
}

function writeStore() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(readStore()))
  } catch {
    // In-memory copy remains authoritative for this page view.
  }
}

/**
 * True when the user has starred this command.
 * @param {string} code - the command template the vote belongs to
 */
export function hasVoted(code) {
  const store = readStore()
  return store[voteKey(code)] === 1
}

/**
 * Toggle the vote and return the new state.
 * @param {string} code
 * @returns {boolean} true when the command is now starred
 */
export function toggleVote(code) {
  const key = voteKey(code)
  const store = readStore()
  const next = store[key] !== 1
  if (next) store[key] = 1
  else delete store[key]
  writeStore()
  return next
}

/** Only used by tests — forget the in-memory copy. */
export function resetVoteCache() {
  cache = null
}
