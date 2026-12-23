import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const container = document.getElementById('root')

// Pre-rendered pages embed their page state and markup → hydrate. The dev
// server and the 404 fallback shell have no state → render from scratch,
// deriving the route from window.location.
let initialState = null
const stateEl = document.getElementById('__cveon-state__')
if (stateEl) {
  try {
    initialState = JSON.parse(stateEl.textContent || 'null')
  } catch {
    initialState = null
  }
}

if (initialState && container?.firstElementChild) {
  hydrateRoot(
    container,
    <StrictMode>
      <App initialState={initialState} />
    </StrictMode>
  )
} else {
  createRoot(container).render(
    <StrictMode>
      <App initialState={initialState} />
    </StrictMode>
  )
}

// Offline shell: register the service worker in production builds only, so
// `vite dev` is never intercepted. The SW caches the static bundle (same-origin
// assets) and deliberately never touches cross-origin intelligence feeds —
// lookups stay live and nothing query-related is ever stored.
// NOTE: BASE_URL-aware (vite base) so registration also works when the
// site is served from a subpath, e.g. GitHub Pages project sites.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(() => {
      // Offline shell is a progressive enhancement — ignore failures.
    })
  })
}
