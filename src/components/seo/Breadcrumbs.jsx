import { withBase } from '../../seo/config'

/**
 * Visible breadcrumb trail. Rendered on CVE, KEV, batch and compare pages so
 * the BreadcrumbList JSON-LD always corresponds to visible content and users
 * get an easy way back to the CVE directory.
 */
export default function Breadcrumbs({ items = [] }) {
  if (!items.length) return null
  return (
    <nav aria-label="Breadcrumb" className="text-xs text-gray-500 flex flex-wrap items-center gap-1.5 mb-4">
      {items.map((item, i) => {
        const last = i === items.length - 1
        return (
          <span key={`${item.path}-${i}`} className="inline-flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {last
              ? <span className="text-gray-400" aria-current="page">{item.name}</span>
              : <a href={withBase(item.path)} className="hover:text-gray-300">{item.name}</a>}
          </span>
        )
      })}
    </nav>
  )
}
