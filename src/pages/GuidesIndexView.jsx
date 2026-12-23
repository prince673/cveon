import { formatDate } from '../utils/formatters'
import { withBase } from '../seo/config'
import { GUIDES } from '../data/content/guides'

export default function GuidesIndexView() {
  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
        <a href={withBase('/')} className="hover:text-gray-300">Home</a>
        <span aria-hidden="true">/</span>
        <span className="text-gray-400">Guides</span>
      </nav>

      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-100">CVE and vulnerability management guides</h1>
        <p className="text-sm text-[#8b949e] leading-relaxed mt-2 max-w-3xl">
          Practical, plain-language guides to the signals behind every CVE analysis on CVEon:
          CVSS severity, FIRST EPSS exploitation probability, the CISA KEV catalog, risk
          prioritization, remediation workflows, Nuclei detection templates and reading CVE records.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map(guide => (
          <article key={guide.slug} className="card flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <span className="section-label">{guide.category}</span>
              <span className="text-[10px] text-gray-500">· {guide.readingMinutes} min read</span>
            </div>
            <h2 className="text-base font-semibold text-gray-100 mb-2">
              <a href={withBase(`/guides/${guide.slug}/`)} className="hover:text-accent-cyan transition-colors">
                {guide.title}
              </a>
            </h2>
            <p className="text-sm text-gray-400 leading-relaxed flex-1">{guide.description}</p>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-dark-border/60">
              <a href={withBase(`/guides/${guide.slug}/`)} className="text-xs text-accent-cyan hover:underline">
                Read guide →
              </a>
              <span className="text-[10px] font-mono text-gray-500">Updated {formatDate(guide.updated)}</span>
            </div>
          </article>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        Need a specific CVE? <a href={withBase('/')} className="text-accent-cyan hover:underline">Search by CVE ID</a> or browse the{' '}
        <a href={withBase('/cve/')} className="text-accent-cyan hover:underline">CVE directory</a> and the{' '}
        <a href={withBase('/kev/')} className="text-accent-cyan hover:underline">CISA KEV catalog</a>.
      </p>
    </div>
  )
}
