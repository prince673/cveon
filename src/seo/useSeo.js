/**
 * Browser head manager. Keeps the document head in sync with the current
 * page's metadata on client-side-only renders (dev server, 404 fallback for
 * live CVE lookups). Pre-rendered pages already ship these tags in the HTML;
 * calling this after hydration is idempotent and keeps them consistent.
 */
import { useEffect } from 'react'
import { escapeJsonForScript } from './head.js'

function upsertMeta(attr, key, content) {
  if (content == null) return
  let el = document.head.querySelector(`meta[${attr}="${CSS.escape(key)}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`)
  if (!href) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

export function applyMetadata(meta) {
  if (typeof document === 'undefined' || !meta) return
  document.title = meta.title
  upsertMeta('name', 'description', meta.description)
  upsertMeta('name', 'robots', meta.robots)
  upsertLink('canonical', meta.canonical || '')

  upsertMeta('property', 'og:type', meta.type || 'website')
  upsertMeta('property', 'og:title', meta.title)
  upsertMeta('property', 'og:description', meta.description)
  if (meta.canonical) upsertMeta('property', 'og:url', meta.canonical)
  if (meta.image) {
    upsertMeta('property', 'og:image', meta.image)
    upsertMeta('property', 'og:image:width', String(meta.imageWidth || 1200))
    upsertMeta('property', 'og:image:height', String(meta.imageHeight || 630))
    upsertMeta('property', 'og:image:alt', meta.imageAlt || meta.title)
  }
  upsertMeta('property', 'article:published_time', meta.publishedTime || null)
  upsertMeta('property', 'article:modified_time', meta.modifiedTime || null)

  upsertMeta('name', 'twitter:card', 'summary_large_image')
  upsertMeta('name', 'twitter:title', meta.title)
  upsertMeta('name', 'twitter:description', meta.description)
  if (meta.image) upsertMeta('name', 'twitter:image', meta.image)
  if (meta.imageAlt) upsertMeta('name', 'twitter:image:alt', meta.imageAlt)

  // Replace all JSON-LD blocks (including the pre-rendered ones in the static
  // HTML) so hydration never duplicates structured data.
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove())
  for (const ld of meta.jsonLd || []) {
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute('data-seo-jsonld', '1')
    script.textContent = escapeJsonForScript(ld)
    document.head.appendChild(script)
  }
}

export function useSeo(meta) {
  useEffect(() => {
    applyMetadata(meta)
  }, [meta])
}
