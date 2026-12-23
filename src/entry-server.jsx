/**
 * SSR entry used only at build time by scripts/seo/build.mjs. Renders a
 * route with the same React tree the browser hydrates, and returns the
 * markup, the per-page <head> tags and the metadata object.
 */
import { Writable } from 'node:stream'
import process from 'node:process'
import { renderToPipeableStream } from 'react-dom/server'
import App from './App.jsx'
import { buildMetadata } from './seo/metadata.js'
import { renderHeadTags } from './seo/head.js'

function renderToHtml(element) {
  return new Promise((resolve, reject) => {
    let html = ''
    let settled = false
    const done = (fn, value) => {
      if (settled) return
      settled = true
      fn(value)
    }
    const writable = new Writable({
      write(chunk, _enc, cb) {
        html += chunk.toString()
        cb()
      },
    })
    writable.on('finish', () => done(resolve, html))
    writable.on('error', err => done(reject, err))

    const { pipe, abort } = renderToPipeableStream(element, {
      onAllReady() {
        pipe(writable)
      },
      onShellError(err) {
        done(reject, err)
      },
      onError(err) {
        // Recoverable render errors are logged but do not abort the page.
        if (process.env.SEO_SSR_DEBUG) console.error('[ssr]', err?.message || err)
      },
    })
    const timer = setTimeout(() => {
      try { abort() } catch { /* already finished */ }
      done(reject, new Error('SSR render timed out'))
    }, 20000)
    timer.unref?.()
    writable.on('finish', () => clearTimeout(timer))
  })
}

export async function renderPage(route, state) {
  const html = await renderToHtml(<App initialState={state} />)
  const meta = buildMetadata(route, state)
  const head = renderHeadTags(meta)
  return { html, head, meta }
}
