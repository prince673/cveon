import { withBase } from '../../seo/config'
import { TOOL_CONTENT } from '../../data/content/toolContent'

/**
 * Crawlable explanatory content rendered below the interactive batch/compare
 * tools (and mirrored in their FAQPage JSON-LD).
 */
export default function ToolInfo({ variant }) {
  const content = TOOL_CONTENT[variant]
  if (!content) return null

  return (
    <article className="card mt-6" aria-labelledby={`tool-info-${variant}`}>
      <header className="mb-4">
        <h2 id={`tool-info-${variant}`} className="text-lg font-semibold text-gray-100">
          {content.heading}
        </h2>
        <p className="text-sm text-[#adbac7] leading-relaxed mt-2">{content.intro}</p>
      </header>

      {content.sections.map(section => (
        <section key={section.heading} className="mb-6 last:mb-0">
          <h3 className="text-base font-semibold text-gray-100 mb-2">{section.heading}</h3>
          {(section.paragraphs || []).map(p => (
            <p key={p.slice(0, 48)} className="text-sm text-gray-400 leading-relaxed mb-3">{p}</p>
          ))}
          {section.bullets?.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-400 leading-relaxed">
              {section.bullets.map(b => <li key={b}>{b}</li>)}
            </ul>
          )}
        </section>
      ))}

      {content.faqs?.length > 0 && (
        <section aria-labelledby={`tool-faq-${variant}`} className="pt-5 border-t border-dark-border">
          <h3 id={`tool-faq-${variant}`} className="text-base font-semibold text-gray-100 mb-3">
            Frequently asked questions
          </h3>
          <div className="space-y-4">
            {content.faqs.map(f => (
              <div key={f.q}>
                <h4 className="text-sm font-medium text-gray-200 mb-1">{f.q}</h4>
                <p className="text-sm text-gray-400 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-gray-500 mt-5 pt-4 border-t border-dark-border">
        Related:{' '}
        <a href={withBase('/cve/')} className="text-accent-cyan hover:underline">CVE directory</a>,{' '}
        <a href={withBase('/kev/')} className="text-accent-cyan hover:underline">CISA KEV catalog</a>,{' '}
        <a href={withBase('/guides/cve-risk-prioritization/')} className="text-accent-cyan hover:underline">risk prioritization guide</a>,{' '}
        <a href={withBase('/methodology/')} className="text-accent-cyan hover:underline">methodology</a>.
      </p>
    </article>
  )
}
