import { withBase } from '../seo/config'

export default function NotFoundView() {
  return (
    <div className="space-y-5">
      <section className="card">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-100 mb-3">Page not found</h1>
        <p className="text-sm text-[#adbac7] leading-relaxed mb-4">
          The page you requested does not exist on CVEon. Check the URL, or use one of the
          entry points below to search a CVE ID or browse the vulnerability catalog.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={withBase('/')} className="btn-primary !py-1.5 text-xs">Search a CVE</a>
          <a href={withBase('/cve/')} className="btn-ghost !py-1.5 text-xs">CVE directory</a>
          <a href={withBase('/kev/')} className="btn-ghost !py-1.5 text-xs">CISA KEV catalog</a>
          <a href={withBase('/guides/')} className="btn-ghost !py-1.5 text-xs">Guides</a>
        </div>
      </section>
    </div>
  )
}
