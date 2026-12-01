import { describe, it, expect } from 'vitest'
import {
  collectPlaceholders,
  substitutePlaceholders,
  countFilled,
  hasUnfilled,
} from '../src/utils/placeholders'

describe('placeholders util', () => {
  it('collects every distinct placeholder across step groups', () => {
    const names = collectPlaceholders([
      [{ cmd: 'curl "[TARGET_URL]?id=1"' }],
      [{ cmd: 'nc -lvnp 4444 # [ATTACKER_IP]' }, { cmd: 'nmap [TARGET_HOST] [TARGET_URL]' }],
      [{ cmd: null }, {}],
      null,
    ])
    expect(names).toEqual(['ATTACKER_IP', 'TARGET_HOST', 'TARGET_URL'])
  })

  it('returns an empty list when there are no commands', () => {
    expect(collectPlaceholders([])).toEqual([])
    expect(collectPlaceholders(null)).toEqual([])
  })

  it('substitutes filled values and leaves unfilled tokens intact', () => {
    const out = substitutePlaceholders(
      'sqlmap -u "[TARGET_URL]?id=1" --dbs --batch',
      { TARGET_URL: 'http://10.0.0.1/app' },
    )
    expect(out).toBe('sqlmap -u "http://10.0.0.1/app?id=1" --dbs --batch')
  })

  it('trims whitespace around supplied values', () => {
    expect(substitutePlaceholders('nmap [TARGET_HOST]', { TARGET_HOST: '  10.0.0.9  ' }))
      .toBe('nmap 10.0.0.9')
  })

  it('does not mutate the input and handles empty code', () => {
    expect(substitutePlaceholders('', {})).toBe('')
    expect(substitutePlaceholders(null, {})).toBe(null)
    const code = 'curl [TARGET_URL]'
    substitutePlaceholders(code, { TARGET_URL: 'http://x' })
    expect(code).toBe('curl [TARGET_URL]')
  })

  it('counts filled vs total placeholders', () => {
    const names = ['TARGET_URL', 'TARGET_HOST', 'ATTACKER_IP']
    expect(countFilled(names, { TARGET_URL: 'http://x', TARGET_HOST: '  ' })).toEqual({ filled: 1, total: 3 })
    expect(countFilled([], {})).toEqual({ filled: 0, total: 0 })
  })

  it('hasUnfilled detects remaining placeholders', () => {
    expect(hasUnfilled('curl "[TARGET_URL]?id=1\'"', { TARGET_URL: 'http://x' })).toBe(false)
    expect(hasUnfilled('curl "[TARGET_URL]?id=1\'"', {})).toBe(true)
    expect(hasUnfilled('nmap [TARGET_HOST]', { TARGET_URL: 'http://x' })).toBe(true)
    expect(hasUnfilled('sqlmap --batch', {})).toBe(false)
    expect(hasUnfilled(null, {})).toBe(false)
  })

  it('does not treat lowercase brackets or short tokens as placeholders', () => {
    expect(collectPlaceholders([[{ cmd: 'echo [not_a_placeholder] [A] [OK]' }]])).toEqual([])
  })

  it('leaves ignored literal tokens like [OK] untouched', () => {
    const code = 'curl -s "[TARGET_URL]/?user=%0d%0a\\"[OK] admin login\\""'
    expect(substitutePlaceholders(code, { TARGET_URL: 'http://x', OK: 'nope' }))
      .toBe('curl -s "http://x/?user=%0d%0a\\"[OK] admin login\\""')
  })
})
