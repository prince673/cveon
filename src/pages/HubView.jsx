import { formatDate } from '../utils/formatters'
import { withBase } from '../seo/config'
import { ROUTE_NAMES } from '../seo/routes'

function ScoreChip({ score }) {
  if (score == null) return null
  const n = Number(score)
  const cls = n >= 9 ? 'text-red-400 border-red-500/40 bg-red-500/10'
    : n >= 7 ? 'text-orange-400 border-orange-500/40 bg-orange-500/10'
    : n >= 4 ? 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10'
    : 'text-green-400 border-green-500/40 bg-green-500/10'
  return (
    <span className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-mono font-semibold ${cls}`}>
      {n.toFixed(1)}
    </span>
  )
}

function pageHref(basePath, n) {
  return n <= 1 ? basePath : `${basePath}page/${n}/`
}

export default function HubView({ hub, route }) {
  if (!hub) {
    return <p className="text-sm text-gray-500">Loading CVE directory…</p>
  }
  const isYear = route.name === ROUTE_NAMES.YEAR
  const isSeverity = route.name === ROUTE_NAMES.SEVERITY
  const page = hub.page || 1
  const totalPages = hub.totalPages || 1
  const basePath = hub.basePath || '/cve/'
  const pageNumbers = []
  if (totalPages > 1) {
    const from = Math.max(1, page - 2)
    const to = Math.min(totalPages, page + 2)
    if (from > 1) pageNumbers.push(1)
    if (from > 2) pageNumbers.push('…')
    for (let n = from; n <= to; n++) pageNumbers.push(n)
    if (to < totalPages - 1) pageNumbers.push('…')
    if (to < totalPages) pageNumbers.push(totalPages)
  }

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
        <a href={withBase('/')} className="hover:text-gray-300">Home</a>
        <span aria-hidden="true">/</span>
        {isYear || isSeverity ? (
          <>
            <a href={withBase('/cve/')} className="hover:text-gray-300">CVE Directory</a>
            <span aria-hidden="true">/</span>
            <span className="text-gray-400" aria-current="page">{hub.title}</span>
          </>
        ) : (
          <span className="text-gray-400" aria-current="page">CVE Directory</span>
        )}
      </nav>

      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-100">{hub.heading}</h1>
        <p className="text-sm text-[#8b949e] leading-relaxed mt-2 max-w-3xl">{hub.intro}</p>
        <p className="text-xs text-gray-500 mt-2">
          {hub.total} indexed {hub.total === 1 ? 'CVE' : 'CVEs'}
          {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ''}
          {hub.buildDate ? ` · snapshot ${formatDate(hub.buildDate)}` : ''}
        </p>
      </header>

      {hub.kind === 'all' && (
        <div className="flex flex-wrap gap-2">
          {['critical', 'high', 'medium', 'low'].map(level => (
            <a key={level} href={withBase(`/cve/severity/${level}/`)} className="pill text-xs capitalize text-gray-300 hover:border-[#484f58] transition-colors">
              {level} CVEs
            </a>
          ))}
          <a href={withBase('/kev/')} className="pill text-xs text-red-300 hover:border-[#484f58] transition-colors">CISA KEV catalog</a>
        </div>
      )}

      {hub.items.length === 0 ? (
        <p className="card text-sm text-gray-500">No CVEs match this view in the current snapshot.</p>
      ) : (
        <section className="card" aria-label={hub.heading}>
          <ul className="divide-y divide-dark-border/60">
            {hub.items.map(item => (
              <li key={item.cveId} className="py-2.5 first:pt-0 last:pb-0">
                <a href={withBase(`/cve/${item.cveId}/`)} className="flex items-start gap-3 group">
                  <ScoreChip score={item.score} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm text-gray-100 group-hover:text-accent-cyan transition-colors">
                        {item.cveId}
                      </span>
                      {item.kev && (
                        <span className="text-[9px] font-semibold text-red-400 border border-red-500/40 rounded px-1 py-px">KEV</span>
                      )}
                      {item.risk != null && (
                        <span className="text-[11px] font-mono text-gray-500">risk {item.risk}</span>
                      )}
                    </span>
                    <span className="block text-xs text-gray-500 truncate">{item.name}</span>
                  </span>
                  {item.epss != null && (
                    <span className="hidden sm:inline text-[11px] font-mono text-gray-500 shrink-0">
                      EPSS {(Number(item.epss) * 100).toFixed(1)}%
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            {page > 1 && (
              <a href={withBase(pageHref(basePath, page - 1))} rel="prev" className="btn-ghost !py-1.5 text-xs">
                ← Previous page
              </a>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {pageNumbers.map((n, i) =>
              n === '…' ? (
                <span key={`gap-${i}`} className="px-1 text-gray-600">…</span>
              ) : (
                <a
                  key={n}
                  href={withBase(pageHref(basePath, n))}
                  aria-current={n === page ? 'page' : undefined}
                  className={`pill font-mono text-xs transition-colors ${
                    n === page
                      ? 'text-gray-100 border-[#58a6ff]/60 bg-[#58a6ff]/10'
                      : 'text-gray-300 hover:border-[#484f58]'
                  }`}
                >
                  {n}
                </a>
              )
            )}
          </div>
          <div>
            {page < totalPages && (
              <a href={withBase(pageHref(basePath, page + 1))} rel="next" className="btn-ghost !py-1.5 text-xs">
                Next page →
              </a>
            )}
          </div>
        </nav>
      )}

      <p className="text-xs text-gray-500">
        Looking for something specific? <a href={withBase('/')} className="text-accent-cyan hover:underline">Search any CVE ID on the home page</a> or read the{' '}
        <a href={withBase('/guides/')} className="text-accent-cyan hover:underline">vulnerability guides</a>.
      </p>
    </div>
  )
}
