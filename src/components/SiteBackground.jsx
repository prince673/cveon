import { Component, Suspense, lazy, useEffect, useState } from 'react'

const ShapeWaves = lazy(() => import('./ShapeWaves'))

/**
 * If WebGPU is missing, the lazy chunk fails to load, or a shader crashes, the
 * background must never take the page down with it. Render nothing from the
 * boundary and let the CSS fallback show instead.
 */
class SilentBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {}

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Whole-site background.
 *
 * ShapeWaves runs on WebGPU, which is not available in every browser (and is
 * disabled on non-secure origins). The CSS layer underneath always renders,
 * so the site is visible even when the effect is not.
 */
export default function SiteBackground({ theme }) {
  const light = theme === 'light'
  // Probe WebGPU after mount only: keeps SSR/hydration markup identical and
  // defers the heavy shader chunk so it never competes with LCP.
  const [supported, setSupported] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(typeof navigator !== 'undefined' && typeof navigator.gpu?.requestAdapter === 'function')
  }, [])

  return (
    <div className="site-bg fixed inset-0 z-0" aria-hidden="true">
      <div className="site-bg__fallback" />

      {supported && (
        <SilentBoundary>
          <Suspense fallback={null}>
            <ShapeWaves
              backgroundColor={light ? '#f6f8fa' : '#05070d'}
              color={light ? '#b3c0ca' : '#3f5b6a'}
              hoverColor={light ? '#0969da' : '#58a6ff'}
              shapes="mixed"
              cellSize={10}
              dotSize={0.24}
              speed={0.26}
              scale={1.05}
              contrast={1.18}
              brightness={0.32}
              flow={0.015}
              direction={35}
              fade={0.42}
              interactive
              splashRadius={44}
              splashStrength={0.55}
              glow={0.7}
              intro
              introDuration={1.2}
              onError={error => {
                if (import.meta.env.DEV) {
                  console.warn('[background] WebGPU effect unavailable:', error?.message ?? error)
                }
              }}
            />
          </Suspense>
        </SilentBoundary>
      )}
    </div>
  )
}
