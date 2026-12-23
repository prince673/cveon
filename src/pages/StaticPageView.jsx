import { withBase } from '../seo/config'
import NotFoundView from './NotFoundView'

export default function StaticPageView({ page }) {
  if (!page) return <NotFoundView />

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
        <a href={withBase('/')} className="hover:text-gray-300">Home</a>
        <span aria-hidden="true">/</span>
        <span className="text-gray-400">{page.title}</span>
      </nav>

      <article className="card">
        <header className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-100">{page.title}</h1>
          <p className="text-sm text-[#adbac7] leading-relaxed mt-3">{page.intro}</p>
        </header>

        {page.sections.map(section => (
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
          </section>
        ))}

        {page.links?.length > 0 && (
          <footer className="mt-8 pt-5 border-t border-dark-border flex flex-wrap gap-2">
            {page.links.map(l => (
              <a key={l.path} href={withBase(l.path)} className="btn-ghost !py-1.5 text-xs">
                {l.label} →
              </a>
            ))}
          </footer>
        )}
      </article>
    </div>
  )
}
