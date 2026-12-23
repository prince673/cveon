import { useCallback, useEffect, useMemo, useState } from 'react'
import { getKevFeed } from '../services/api'
import { formatDate } from '../utils/formatters'
import { withBase } from '../seo/config'
import { SearchIcon, WarningIcon, ArrowLeftIcon } from './icons'

// /kev/ — additions to the CISA Known Exploited Vulnerabilities catalog,
// newest first. Pre-rendered pages carry the newest 50 entries so the catalog
// is crawlable without JavaScript. The full catalog (~140 KB gzipped) is only
// fetched in the browser when the visitor searches or asks for more entries.

const PAGE = 50

export default function KevFeedView({ initialEntries = null, total = null }) {
  const [entries, setEntries] = useState(initialEntries?.length ? initialEntries : null)
  const [fullEntries, setFullEntries] = useState(null)
  const [loadingFull, setLoadingFull] = useState(false)
  const [totalCount, setTotalCount] = useState(total || initialEntries?.length || null)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const loadFull = useCallback(async () => {
    if (fullEntries || loadingFull) return
    setLoadingFull(true)
    try {
      // 1. Statically generated snapshot (no third-party request)
      try {
        const res = await fetch(withBase('/data/kev.json'), { headers: { Accept: 'application/json' } })
        if (res.ok) {
          const data = await res.json()
          const list = Array.isArray(data) ? data : data?.entries
          if (Array.isArray(list) && list.length) {
            setFullEntries(list)
            setEntries(list)
            setTotalCount(data.total || list.length)
            setError(null)
            return
          }
        }
      } catch { /* fall through to the live feed */ }

      // 2. Live CISA feed (fallback)
      const data = await getKevFeed()
      if (data?.length) {
        setFullEntries(data)
        setEntries(data)
        setTotalCount(data.length)
      }
    } catch (err) {
      setError(err?.message || 'Could not load the full KEV catalog.')
    } finally {
      setLoadingFull(false)
    }
  }, [fullEntries, loadingFull])

  useEffect(() => {
    // Dev server / 404 shell (no pre-rendered entries): load the catalog on mount.
    if (!initialEntries?.length) loadFull()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    if (!entries) return []
    const q = query.trim().toLowerCase()
    return q
      ? entries.filter(e =>
          e.cve_id.toLowerCase().includes(q) ||
          (e.vendor || '').toLowerCase().includes(q) ||
          (e.product || '').toLowerCase().includes(q) ||
          (e.vulnerability_name || '').toLowerCase().includes(q))
      : entries
  }, [entries, query])

  function handleQueryChange(value) {
    setQuery(value)
    setLimit(PAGE)
    // Searching the catalog needs the full list, not just the pre-rendered 50.
    if (value.trim() && !fullEntries) loadFull()
  }

  function handleShowMore() {
    if (!fullEntries) loadFull()
    setLimit(l => l + PAGE)
  }

  if (error) {
    return (
      <div className="card border-red-500/40 bg-red-500/[0.06]">
        <h2 className="font-semibold text-red-400 text-sm mb-1">KEV feed unavailable</h2>
        <p className="text-gray-400 text-sm">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2.5">
        <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400">
          <WarningIcon size={15} />
        </span>
        <h1 className="text-base font-semibold text-gray-100">
          CISA KEV catalog — known exploited vulnerabilities
        </h1>
        {entries && (
          <span className="text-xs text-gray-500 ml-auto">
            {totalCount || entries.length} known exploited vulnerabilities
          </span>
        )}
      </header>

      <p className="text-sm text-[#8b949e] leading-relaxed">
        Vulnerabilities with confirmed in-the-wild exploitation, newest additions first, taken
        from CISA&apos;s Known Exploited Vulnerabilities catalog and enriched with NVD, FIRST EPSS
        and Nuclei template metadata. Select any entry for its full CVE analysis: CVSS score,
        EPSS probability, affected versions, detection steps and remediation. Entries link
        directly to <a href={withBase('/cve/')} className="text-accent-cyan hover:underline">CVE pages</a>;
        see also the <a href={withBase('/guides/what-is-cisa-kev/')} className="text-accent-cyan hover:underline">CISA KEV guide</a>.
      </p>

      <div className="relative">
        <SearchIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8b949e]" />
        <input
          type="text"
          className="input-field pl-10 h-10"
          value={query}
          onChange={e => handleQueryChange(e.target.value)}
          placeholder="Filter by CVE ID, vendor, product…"
          spellCheck={false}
          autoComplete="off"
          aria-label="Filter KEV catalog"
        />
        {loadingFull && (
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] text-gray-500">
            Loading full catalog…
          </span>
        )}
      </div>

      {!entries && (
        <div className="card space-y-2.5" role="status" aria-label="Loading KEV catalog">
          {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton h-9 w-full" />)}
        </div>
      )}

      {entries && (
        <section className="card" aria-label="CISA KEV entries">
          {entries.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-6">
              The KEV catalog could not be loaded right now. Please retry later.
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-6">
              {query.trim() && !fullEntries
                ? 'Loading the full catalog to search…'
                : `No KEV entries match “${query}”.`}
            </p>
          ) : (
            <>
              <div className="hidden md:grid grid-cols-[140px_1fr_110px_110px] gap-3 px-3 pb-2
                              border-b border-dark-border text-[11px] uppercase tracking-wide text-gray-500">
                <span>CVE ID</span>
                <span>Vendor · Product</span>
                <span>Added</span>
                <span className="text-right">Due</span>
              </div>
              <div className="flex flex-col gap-0.5 mt-1">
                {filtered.slice(0, limit).map(e => (
                  <a
                    key={e.cve_id}
                    href={withBase(`/cve/${e.cve_id}/`)}
                    className="w-full grid grid-cols-[1fr_90px] md:grid-cols-[140px_1fr_110px_110px] items-center
                               gap-3 px-3 py-2.5 text-left rounded-lg hover:bg-white/[0.03]
                               transition-colors border border-transparent hover:border-dark-border"
                  >
                    <span className="font-mono text-sm text-gray-100 flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{e.cve_id}</span>
                      {e.known_ransomware_campaign_use && (
                        <span className="shrink-0 text-[9px] font-semibold text-red-400 border border-red-500/40 rounded px-1 py-px">
                          Ransomware
                        </span>
                      )}
                    </span>
                    <span className="hidden md:block min-w-0">
                      <span className="block text-xs text-gray-300 truncate">
                        {[e.vendor, e.product].filter(Boolean).join(' · ')}
                      </span>
                      {e.vulnerability_name && (
                        <span className="block text-[11px] text-gray-500 truncate">{e.vulnerability_name}</span>
                      )}
                    </span>
                    <span className="text-xs text-[#8b949e] font-mono">{formatDate(e.date_added)}</span>
                    <span className="text-xs text-gray-500 font-mono text-right flex items-center justify-end gap-1">
                      {e.due_date ? formatDate(e.due_date) : '—'}
                      <ArrowLeftIcon size={11} className="rotate-180 text-accent-cyan hidden md:inline" />
                    </span>
                  </a>
                ))}
              </div>
              {filtered.length > limit && (
                <div className="flex justify-center pt-3">
                  <button
                    onClick={handleShowMore}
                    disabled={loadingFull && !fullEntries}
                    className="btn-ghost"
                  >
                    {loadingFull && !fullEntries
                      ? 'Loading full catalog…'
                      : `Show ${Math.min(PAGE, filtered.length - limit)} more`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
