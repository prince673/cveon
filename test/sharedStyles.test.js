import { describe, it, expect } from 'vitest'
import { severityLabel, getSeverity, severitySolidBg } from '../src/utils/formatters'
import { PRIORITY_STYLES, PRIORITY_RINGS, priorityStyle } from '../src/utils/priorityStyles'

describe('severityLabel', () => {
  it('maps CVSS bands to labels', () => {
    expect(severityLabel(9.8)).toBe('Critical')
    expect(severityLabel('9')).toBe('Critical')
    expect(severityLabel(7.0)).toBe('High')
    expect(severityLabel(4.0)).toBe('Medium')
    expect(severityLabel(0)).toBe('Low')
    expect(severityLabel(null)).toBe('Unknown')
    expect(severityLabel('n/a')).toBe('Unknown')
  })

  it('agrees with getSeverity', () => {
    for (const score of [10, 9, 8.9, 7, 6.9, 4, 3.9, 0]) {
      expect(getSeverity(score).label).toBe(severityLabel(score))
    }
  })

  it('returns solid chip backgrounds', () => {
    expect(severitySolidBg('CRITICAL')).toBe('bg-red-500')
    expect(severitySolidBg('low')).toBe('bg-green-500')
    expect(severitySolidBg(null)).toBe('bg-gray-500')
  })
})

describe('priority styles', () => {
  it('has one palette for all four priorities', () => {
    expect(Object.keys(PRIORITY_STYLES)).toEqual(['P1', 'P2', 'P3', 'P4'])
    expect(PRIORITY_RINGS).toEqual({
      P1: '#f85149',
      P2: '#db6d28',
      P3: '#d29922',
      P4: '#3fb950',
    })
  })

  it('falls back to P4 for unknown priorities', () => {
    expect(priorityStyle('P1')).toBe(PRIORITY_STYLES.P1)
    expect(priorityStyle('nope')).toBe(PRIORITY_STYLES.P4)
    expect(priorityStyle(undefined)).toBe(PRIORITY_STYLES.P4)
  })
})
