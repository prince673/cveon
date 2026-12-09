import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  voteKey,
  hasVoted,
  toggleVote,
  resetVoteCache,
} from '../src/utils/commandVotes'

const STORAGE_KEY = 'cveon:command-votes:v1'

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    clear: () => map.clear(),
    dump: () => Object.fromEntries(map),
  }
}

describe('voteKey', () => {
  it('is stable for whitespace-only differences', () => {
    expect(voteKey('curl  -s   "http://x"')).toBe(voteKey(' curl -s "http://x" '))
  })

  it('is different for different commands', () => {
    expect(voteKey('nmap -p 80 10.0.0.1')).not.toBe(voteKey('nmap -p 443 10.0.0.1'))
  })

  it('does not contain the command text', () => {
    expect(voteKey('sqlmap -u http://secret-lab.local')).not.toContain('secret')
  })
})

describe('local command votes', () => {
  beforeEach(() => {
    globalThis.localStorage = makeStorage()
    resetVoteCache()
  })

  afterEach(() => {
    delete globalThis.localStorage
    resetVoteCache()
  })

  it('starts unvoted', () => {
    expect(hasVoted('nmap -p 80 10.0.0.1')).toBe(false)
  })

  it('toggles on and off and returns the new state', () => {
    const cmd = 'curl -s "http://10.0.0.1/app"'
    expect(toggleVote(cmd)).toBe(true)
    expect(hasVoted(cmd)).toBe(true)
    expect(toggleVote(cmd)).toBe(false)
    expect(hasVoted(cmd)).toBe(false)
  })

  it('persists in localStorage and reloads with a fresh cache', () => {
    const cmd = 'nuclei -u http://10.0.0.1'
    toggleVote(cmd)
    resetVoteCache()
    expect(hasVoted(cmd)).toBe(true)

    const stored = JSON.parse(globalThis.localStorage.dump()[STORAGE_KEY])
    expect(stored[voteKey(cmd)]).toBe(1)
  })

  it('keeps votes separate per command', () => {
    toggleVote('echo a')
    expect(hasVoted('echo a')).toBe(true)
    expect(hasVoted('echo b')).toBe(false)
  })

  it('stores only hashes, never command text', () => {
    toggleVote('curl -u admin:password http://10.0.0.1')
    const raw = globalThis.localStorage.dump()[STORAGE_KEY]
    expect(raw).not.toContain('admin')
    expect(raw).not.toContain('10.0.0.1')
  })

  it('ignores corrupted storage', () => {
    globalThis.localStorage = makeStorage({ [STORAGE_KEY]: '{not json' })
    resetVoteCache()
    expect(hasVoted('echo ok')).toBe(false)
    expect(toggleVote('echo ok')).toBe(true)
  })

  it('still works for the page view when storage is blocked', () => {
    globalThis.localStorage = {
      getItem() { throw new Error('blocked') },
      setItem() { throw new Error('blocked') },
    }
    resetVoteCache()
    expect(toggleVote('echo ok')).toBe(true)
    expect(hasVoted('echo ok')).toBe(true)
  })
})
