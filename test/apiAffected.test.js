import { describe, it, expect } from 'vitest'
import { parseCpeAffected } from '../src/services/api'

describe('parseCpeAffected', () => {
  it('keeps vendor/product and version ranges from NVD cpeMatch', () => {
    const affected = parseCpeAffected([
      {
        nodes: [
          {
            cpeMatch: [
              {
                criteria: 'cpe:2.3:a:apache:log4j:*:*:*:*:*:*:*:*',
                vulnerable: true,
                versionStartIncluding: '2.0-beta9',
                versionEndExcluding: '2.15.0',
              },
            ],
          },
        ],
      },
    ])

    expect(affected).toHaveLength(1)
    expect(affected[0]).toMatchObject({
      vendor: 'apache',
      product: 'log4j',
      version: null,
      vulnerable: true,
      range: { from: '2.0-beta9', fromExclusive: null, to: null, toExclusive: '2.15.0' },
    })
  })

  it('records an exact version and skips wildcards', () => {
    const affected = parseCpeAffected([
      {
        nodes: [
          {
            cpeMatch: [
              { criteria: 'cpe:2.3:a:acme:widget:1.2.3:*:*:*:*:*:*:*' },
              { criteria: 'cpe:2.3:a:acme:widget:*:*:*:*:*:*:*:*' },
            ],
          },
        ],
      },
    ])
    expect(affected.map(a => a.version)).toEqual(['1.2.3', null])
  })

  it('deduplicates identical entries and ignores malformed CPFs', () => {
    const match = { criteria: 'cpe:2.3:a:acme:widget:1.0:*:*:*:*:*:*:*' }
    const affected = parseCpeAffected([
      { nodes: [{ cpeMatch: [match, match, { criteria: 'cpe:2.3' }, {}] }] },
    ])
    expect(affected).toHaveLength(1)
  })

  it('handles missing configurations', () => {
    expect(parseCpeAffected(undefined)).toEqual([])
    expect(parseCpeAffected([])).toEqual([])
  })
})
