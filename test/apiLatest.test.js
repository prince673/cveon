import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchNewestCves } from '../src/services/api'

const row = (id, published, score = 7.5) => ({
  cve: {
    id,
    published,
    descriptions: [{ lang: 'en', value: `Description for ${id}` }],
    metrics: {
      cvssMetricV31: [{ cvssData: { baseScore: score, baseSeverity: 'High' } }],
    },
  },
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchNewestCves', () => {
  it('maps NVD rows and returns newest first, capped at the limit', async () => {
    const payload = {
      vulnerabilities: [
        row('CVE-2024-0002', '2024-02-02T00:00:00.000'),
        row('CVE-2024-0003', '2024-03-03T00:00:00.000', 9.8),
        row('CVE-2024-0001', '2024-01-01T00:00:00.000', 5.0),
      ],
    }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => payload,
    })
    vi.stubGlobal('fetch', fetchMock)

    const items = await fetchNewestCves(2)
    expect(items.map(i => i.id)).toEqual(['CVE-2024-0003', 'CVE-2024-0002'])
    expect(items[0]).toEqual({
      id: 'CVE-2024-0003',
      description: 'Description for CVE-2024-0003',
      published: '2024-03-03T00:00:00.000',
      score: 9.8,
      severity: 'High',
    })

    // NVD API 2.0 rejects sortBy/sortOrder, so the helper must use the
    // documented date-window parameters instead.
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.searchParams.get('resultsPerPage')).toBe('2000')
    expect(url.searchParams.has('sortBy')).toBe(false)
    expect(url.searchParams.get('pubStartDate')).toBeTruthy()
    expect(url.searchParams.get('pubEndDate')).toBeTruthy()
  })

  it('surfaces a readable error when NVD is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    await expect(fetchNewestCves(4)).rejects.toThrow('NVD feed unavailable')
  })
})
