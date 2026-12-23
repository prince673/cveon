/**
 * Serialize page metadata into <head> tags. Used by the static SSR build so
 * every generated HTML file carries its own title, description, canonical,
 * Open Graph, Twitter card and JSON-LD.
 */
import { SITE_NAME, siteUrl } from './config.js'

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function escapeJsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function renderHeadTags(meta) {
  if (!meta) return ''
  const lines = []
  const push = tag => lines.push(`    ${tag}`)

  push(`<title>${escapeHtml(meta.title)}</title>`)
  push(`<meta name="description" content="${escapeHtml(meta.description)}" />`)
  push(`<meta name="robots" content="${escapeHtml(meta.robots)}" />`)
  if (meta.canonical) {
    push(`<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`)
  }
  if (meta.author) {
    push(`<meta name="author" content="${escapeHtml(meta.author)}" />`)
  }

  // Open Graph
  push(`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`)
  push(`<meta property="og:locale" content="en_US" />`)
  push(`<meta property="og:type" content="${escapeHtml(meta.type || 'website')}" />`)
  push(`<meta property="og:title" content="${escapeHtml(meta.title)}" />`)
  push(`<meta property="og:description" content="${escapeHtml(meta.description)}" />`)
  if (meta.canonical) push(`<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`)
  if (meta.image) {
    push(`<meta property="og:image" content="${escapeHtml(meta.image)}" />`)
    push(`<meta property="og:image:width" content="${meta.imageWidth || 1200}" />`)
    push(`<meta property="og:image:height" content="${meta.imageHeight || 630}" />`)
    push(`<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt || meta.title)}" />`)
  }
  if (meta.publishedTime) {
    push(`<meta property="article:published_time" content="${escapeHtml(meta.publishedTime)}" />`)
  }
  if (meta.modifiedTime) {
    push(`<meta property="article:modified_time" content="${escapeHtml(meta.modifiedTime)}" />`)
  }

  // Twitter card
  push(`<meta name="twitter:card" content="summary_large_image" />`)
  push(`<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`)
  push(`<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`)
  if (meta.image) push(`<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`)
  if (meta.imageAlt) push(`<meta name="twitter:image:alt" content="${escapeHtml(meta.imageAlt)}" />`)

  for (const ld of meta.jsonLd || []) {
    push(`<script type="application/ld+json">${escapeJsonForScript(ld)}</script>`)
  }

  return lines.join('\n')
}

export function defaultNotFoundMeta(path) {
  return {
    title: 'Page Not Found | CVEon',
    description: 'The requested page could not be found. Browse the CVE directory or search for a CVE ID on CVEon.',
    canonical: '',
    robots: 'noindex, follow',
    type: 'website',
    image: siteUrl('/og/page/home.png'),
    imageAlt: 'CVEon — Vulnerability Intelligence',
    jsonLd: [],
    path,
  }
}
