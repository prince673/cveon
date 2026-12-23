import { formatDate } from '../utils/formatters'
import { withBase } from '../seo/config'
import { getGuide } from '../data/content/guides'
import NotFoundView from './NotFoundView'

export default function GuideArticleView({ guide }) {
  if (!guide) return <NotFoundView />

  const related = (guide.related || []).map(getGuide).filter(Boolean)

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
        <a href={withBase('/')} className="hover:text-gray-300">Home</a>
        <span aria-hidden="true">/</span>
        <a href={withBase('/guides/')} className="hover:text-gray-300">Guides</a>
        <span aria-hidden="true">/</span>
        <span className="text-gray-400" aria-current="page">{guide.title}</span>
      </nav>

      <article className="card">
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="section-label">{guide.category}</span>
            <span className="text-[10px] text-gray-500">· {guide.readingMinutes} min read</span>
            <span className="text-[10px] font-mono text-gray-500">· Updated {formatDate(guide.updated)}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-100">{guide.title}</h1>
          <p className="text-sm text-[#adbac7] leading-relaxed mt-3">{guide.description}</p>
        </header>

        {guide.sections.map(section => (
          <section key={section.heading} className="mb-7 last:mb-0">
            <h2 className="text-base font-semibold text-gray-100 mb-2">{section.heading}</h2>
            {(section.paragraphs || []).map(p => (
              <p key={p.slice(0, 48)} className="text-sm text-gray-400 leading-relaxed mb-3">{p}</p>
            ))}
            {section.bullets?.length > 0 && (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-400 leading-relaxed">
                {section.bullets.map(b => <li key={b}>{b}</li>)}
              </ul>
            )}
            {section.steps?.length > 0 && (
              <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-400 leading-relaxed">
                {section.steps.map(s => <li key={s}>{s}</li>)}
              </ol>
            )}
          </section>
        ))}

        {guide.faqs?.length > 0 && (
          <section className="mt-8 pt-6 border-t border-dark-border" aria-labelledby="guide-faq-heading">
            <h2 id="guide-faq-heading" className="text-base font-semibold text-gray-100 mb-3">Frequently asked questions</h2>
            <div className="space-y-4">
              {guide.faqs.map(f => (
                <div key={f.q}>
                  <h3 className="text-sm font-medium text-gray-200 mb-1">{f.q}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </article>

      <section className="card" aria-labelledby="guide-cta-heading">
        <h2 id="guide-cta-heading" className="text-base font-semibold text-gray-100 mb-2">Put it into practice</h2>
        <p className="text-sm text-gray-400 leading-relaxed mb-3">
          Look up any CVE ID to see its CVSS score, EPSS probability, CISA KEV status,
          affected products, detection steps and remediation — or browse the catalog.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={withBase('/')} className="btn-primary !py-1.5 text-xs">Search a CVE</a>
          <a href={withBase('/kev/')} className="btn-ghost !py-1.5 text-xs">CISA KEV catalog</a>
          <a href={withBase('/cve/')} className="btn-ghost !py-1.5 text-xs">CVE directory</a>
          <a href={withBase('/methodology/')} className="btn-ghost !py-1.5 text-xs">Risk methodology</a>
        </div>
      </section>

      {related.length > 0 && (
        <section className="card" aria-labelledby="guide-related-heading">
          <h2 id="guide-related-heading" className="text-base font-semibold text-gray-100 mb-3">Related guides</h2>
          <ul className="space-y-2">
            {related.map(g => (
              <li key={g.slug}>
                <a href={withBase(`/guides/${g.slug}/`)} className="text-sm text-gray-200 hover:text-accent-cyan transition-colors">
                  {g.title}
                </a>
                <p className="text-xs text-gray-500">{g.description}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
