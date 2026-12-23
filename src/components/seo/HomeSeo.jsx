import { formatDate } from '../../utils/formatters'
import { withBase } from '../../seo/config'
import { GUIDES } from '../../data/content/guides'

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

function CveList({ items, emptyLabel }) {
  if (!items?.length) return <p className="text-sm text-gray-500">{emptyLabel}</p>
  return (
    <ul className="divide-y divide-dark-border/60">
      {items.map(item => (
        <li key={item.cveId} className="py-2 first:pt-0 last:pb-0">
          <a
            href={withBase(`/cve/${item.cveId}/`)}
            className="flex items-start gap-2.5 group"
          >
            <ScoreChip score={item.score} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[13px] text-gray-100 group-hover:text-accent-cyan transition-colors">
                  {item.cveId}
                </span>
                {item.kev && (
                  <span className="text-[9px] font-semibold text-red-400 border border-red-500/40 rounded px-1 py-px">KEV</span>
                )}
              </span>
              <span className="block text-xs text-gray-500 truncate">{item.name}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Server-rendered home-page content. It gives the home page real, crawlable
 * text and internal links (latest critical CVEs, KEV additions, year/severity
 * hubs, guides, trust pages) while the interactive search stays above it.
 */
export default function HomeSeo({ home }) {
  if (!home) return null
  const { stats = {}, years = [], latest = [], topCritical = [], kevRecent = [] } = home

  return (
    <div className="mt-8 space-y-5">
      <section className="card" aria-labelledby="home-about-heading">
        <h2 id="home-about-heading" className="text-base font-semibold text-gray-100 mb-2">
          CVE intelligence that stays in your browser
        </h2>
        <p className="text-sm text-[#adbac7] leading-relaxed">
          CVEon turns public vulnerability data from NVD, CISA KEV, FIRST EPSS and the
          ProjectDiscovery Nuclei template index into one explainable risk view per CVE:
          CVSS severity, exploitation probability, confirmed in-the-wild exploitation,
          affected versions, detection steps and remediation guidance. No account, no
          tracking and no server-side storage — every lookup runs in your browser.
        </p>
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="stat-box">
            <dt className="section-label">CVE analyses</dt>
            <dd className="text-xl font-bold text-gray-100">{stats.indexable ?? 0}</dd>
          </div>
          <div className="stat-box">
            <dt className="section-label">CISA KEV entries</dt>
            <dd className="text-xl font-bold text-red-400">{stats.kev ?? 0}</dd>
          </div>
          <div className="stat-box">
            <dt className="section-label">Critical CVEs</dt>
            <dd className="text-xl font-bold text-orange-400">{stats.critical ?? 0}</dd>
          </div>
          <div className="stat-box">
            <dt className="section-label">Years covered</dt>
            <dd className="text-xl font-bold text-gray-100">{stats.years ?? 0}</dd>
          </div>
        </dl>
        <p className="text-xs text-gray-500 mt-3">
          Snapshot generated {formatDate(home.buildDate)}. Read the{' '}
          <a href={withBase('/methodology/')} className="text-accent-cyan hover:underline">risk scoring methodology</a>,{' '}
          <a href={withBase('/about/')} className="text-accent-cyan hover:underline">about CVEon</a> or the{' '}
          <a href={withBase('/privacy/')} className="text-accent-cyan hover:underline">privacy model</a>.
        </p>
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="card" aria-labelledby="home-critical-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="home-critical-heading" className="text-base font-semibold text-gray-100">
              Highest-risk critical CVEs
            </h2>
            <a href={withBase('/cve/severity/critical/')} className="text-xs text-accent-cyan hover:underline">
              All critical →
            </a>
          </div>
          <CveList items={topCritical} emptyLabel="No critical CVEs in the current snapshot." />
        </section>

        <section className="card" aria-labelledby="home-kev-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="home-kev-heading" className="text-base font-semibold text-gray-100">
              Recently added to CISA KEV
            </h2>
            <a href={withBase('/kev/')} className="text-xs text-accent-cyan hover:underline">
              Full KEV catalog →
            </a>
          </div>
          {kevRecent.length ? (
            <ul className="divide-y divide-dark-border/60">
              {kevRecent.map(e => (
                <li key={e.cveId} className="py-2 first:pt-0 last:pb-0">
                  <a href={withBase(`/cve/${e.cveId}/`)} className="flex items-start gap-2.5 group">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[13px] text-gray-100 group-hover:text-accent-cyan transition-colors">
                          {e.cveId}
                        </span>
                        {e.ransomware && (
                          <span className="text-[9px] font-semibold text-red-400 border border-red-500/40 rounded px-1 py-px">Ransomware</span>
                        )}
                      </span>
                      <span className="block text-xs text-gray-500 truncate">{e.name}</span>
                    </span>
                    <span className="text-[11px] font-mono text-gray-500 shrink-0">{formatDate(e.dateAdded)}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">No recent KEV entries in the snapshot.</p>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="home-newest-heading">
        <h2 id="home-newest-heading" className="text-base font-semibold text-gray-100 mb-3">
          Recently published CVE analyses
        </h2>
        <CveList items={latest} emptyLabel="No recent CVEs in the current snapshot." />
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="card" aria-labelledby="home-year-heading">
          <h2 id="home-year-heading" className="text-base font-semibold text-gray-100 mb-3">
            Browse CVEs by year
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {years.map(y => (
              <li key={y.year}>
                <a href={withBase(`/cve/year/${y.year}/`)} className="pill font-mono text-xs text-gray-300 hover:border-[#484f58] transition-colors">
                  {y.year} <span className="text-gray-500">({y.count})</span>
                </a>
              </li>
            ))}
            <li>
              <a href={withBase('/cve/')} className="pill text-xs text-accent-cyan hover:border-[#484f58] transition-colors">
                Full directory →
              </a>
            </li>
          </ul>
          <h3 className="section-label mt-4 mb-2">By severity</h3>
          <ul className="flex flex-wrap gap-1.5">
            {['critical', 'high', 'medium', 'low'].map(level => (
              <li key={level}>
                <a href={withBase(`/cve/severity/${level}/`)} className="pill text-xs text-gray-300 capitalize hover:border-[#484f58] transition-colors">
                  {level}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-labelledby="home-guides-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="home-guides-heading" className="text-base font-semibold text-gray-100">
              Vulnerability management guides
            </h2>
            <a href={withBase('/guides/')} className="text-xs text-accent-cyan hover:underline">
              All guides →
            </a>
          </div>
          <ul className="space-y-2">
            {GUIDES.slice(0, 5).map(g => (
              <li key={g.slug}>
                <a href={withBase(`/guides/${g.slug}/`)} className="text-sm text-gray-200 hover:text-accent-cyan transition-colors">
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
