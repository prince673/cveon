import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import DisclaimerModal      from './components/DisclaimerModal'
import Header               from './components/Header'
import InputForm            from './components/InputForm'
import LoadingSpinner       from './components/LoadingSpinner'
import SkeletonResults      from './components/SkeletonResults'
import VulnerabilityCard    from './components/VulnerabilityCard'
import Footer               from './components/Footer'
import RiskScoreCard        from './components/RiskScoreCard'
import ExploitabilityCard   from './components/ExploitabilityCard'
import BranchedMenu         from './components/BranchedMenu'
import CommandPalette       from './components/CommandPalette'
import LatestIntel          from './components/LatestIntel'
import SiteBackground       from './components/SiteBackground'
import SeoContent           from './components/seo/SeoContent'
import HomeSeo              from './components/seo/HomeSeo'
import HubView              from './pages/HubView'
import GuidesIndexView      from './pages/GuidesIndexView'
import GuideArticleView     from './pages/GuideArticleView'
import StaticPageView       from './pages/StaticPageView'
import NotFoundView         from './pages/NotFoundView'
import Breadcrumbs          from './components/seo/Breadcrumbs'
import ToolInfo             from './components/seo/ToolInfo'
import { lookupCVE, describeApiError } from './services/api'
import { getRecents, getPins, subscribeMemory, addRecent, clearPins } from './utils/sessionMemory'
import { isValidCveId } from './utils/cveFormat'
import { BASE_URL, withBase } from './seo/config'
import { ROUTE_NAMES, parseRoute, stripBase } from './seo/routes'
import { buildMetadata } from './seo/metadata'
import { useSeo } from './seo/useSeo'
import { getGuide } from './data/content/guides'
import { SITE_PAGES } from './data/content/sitePages'
import BatchView from './components/BatchView'
import CompareView from './components/CompareView'
import KevFeedView from './components/KevFeedView'

// The interactive exploitation guide (template catalog + syntax highlighter)
// is the only heavy view kept behind a lazy chunk. It is built and rendered
// client-side after hydration, so pre-rendered HTML never waits on it.
const ExploitationGuide = lazy(() => import('./components/ExploitationGuide'))

const VIEW_PATHS = {
  home: '/',
  batch: '/batch/',
  compare: '/compare/',
  kev: '/kev/',
}

const HUB_ROUTE_NAMES = new Set([ROUTE_NAMES.CVE_INDEX, ROUTE_NAMES.YEAR, ROUTE_NAMES.SEVERITY])
const STATIC_ROUTE_NAMES = new Set([
  ROUTE_NAMES.ABOUT,
  ROUTE_NAMES.METHODOLOGY,
  ROUTE_NAMES.PRIVACY,
  ROUTE_NAMES.DISCLAIMER,
])

function currentRouteFromWindow() {
  if (typeof window === 'undefined') return { name: ROUTE_NAMES.HOME, path: '/' }
  const relative = stripBase(window.location.pathname, BASE_URL)
  return parseRoute(relative)
}

function hubSlugForRoute(route) {
  const page = route.page && route.page !== '1' ? `-p${route.page}` : ''
  if (route.name === ROUTE_NAMES.YEAR) return `year-${route.year}${page}`
  if (route.name === ROUTE_NAMES.SEVERITY) return `severity-${route.severity}${page}`
  return `all${page}`
}

async function fetchJson(path) {
  try {
    const res = await fetch(withBase(path), { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

export default function App({ initialState = null }) {
  const initial = initialState || null
  // Route is fixed for the lifetime of the page: navigation is real MPA
  // navigation to static HTML (crawlable) or, for a CVE missing from the
  // build snapshot, a client-side live lookup rendered from this shell.
  const [route] = useState(() => initial?.route || currentRouteFromWindow())
  const [pageState, setPageState] = useState(initial)
  const [dataStatus, setDataStatus] = useState(() => ({
    loading: Boolean(!initial && route.name === ROUTE_NAMES.CVE),
    error: null,
  }))
  const [theme, setTheme] = useState('dark')
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [memory, setMemory] = useState(() => ({ recents: getRecents(), pins: getPins() }))
  const searchGenRef = useRef(0)

  const cveData = pageState?.cveData || null
  const guide = pageState?.guide || null

  const meta = useMemo(
    () => buildMetadata(route, {
      ...(pageState || {}),
      __cveError: Boolean(dataStatus.error),
      __cveLoading: dataStatus.loading,
    }),
    [route, pageState, dataStatus.error, dataStatus.loading],
  )
  useSeo(meta)

  useEffect(() => subscribeMemory(setMemory), [])

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
  }, [theme])

  async function buildGuideFor(cve) {
    const { buildGuide } = await import('./utils/guideEngine')
    return buildGuide({
      cve_id: cve.cve_id,
      description: cve.description,
      cwes: cve.cwes,
      products: cve.products,
      references: cve.references,
      best_cvss: cve.best_cvss,
      cvss_scores: cve.cvss_scores,
      exploits: cve.exploits,
      kev: cve.kev,
    })
  }

  async function runSearch(cveId) {
    const gen = ++searchGenRef.current
    setDataStatus({ loading: true, error: null })
    try {
      const data = await lookupCVE(cveId)
      if (gen !== searchGenRef.current) return
      addRecent(cveId)
      const built = await buildGuideFor(data)
      if (gen !== searchGenRef.current) return
      setPageState({
        route,
        cveData: data,
        guide: built,
        nucleiTemplate: null,
        relatedCves: [],
        indexable: false,
        buildDate: new Date().toISOString(),
      })
      setDataStatus({ loading: false, error: null })
    } catch (err) {
      if (gen !== searchGenRef.current) return
      setDataStatus({ loading: false, error: err instanceof Error ? err : new Error('An unexpected error occurred.') })
    }
  }

  // Client-side fallback data loading (dev server / 404 shell / live CVE
  // lookups). Pre-rendered pages carry this data in __cveon-state__, so no
  // request is made there and hydration stays deterministic.
  useEffect(() => {
    let alive = true
    async function load() {
      if (route.name === ROUTE_NAMES.CVE) {
        if (!initial?.cveData) {
          await runSearch(route.cveId)
        } else if (!initial?.guide) {
          // The interactive guide is built client-side from the embedded CVE
          // data so the static HTML stays lean; the SEO content is already in
          // the page and the guide appears right after hydration.
          try {
            const built = await buildGuideFor(initial.cveData)
            if (alive) setPageState(prev => ({ ...(prev || {}), guide: built }))
          } catch {
            // The interactive guide is optional — the static analysis is already in the page.
          }
        }
        return
      }
      if (route.name === ROUTE_NAMES.HOME && !initial?.home) {
        const data = await fetchJson('/data/home.json')
        if (alive && data) setPageState(prev => ({ ...(prev || {}), route, home: data, buildDate: data.buildDate }))
      } else if (route.name === ROUTE_NAMES.KEV && !initial?.kevEntries?.length) {
        const data = await fetchJson('/data/kev.json')
        if (alive && data) {
          setPageState(prev => ({
            ...(prev || {}),
            route,
            kevEntries: data.entries || [],
            kevTotal: data.total || (data.entries || []).length,
            buildDate: data.generatedAt,
          }))
        }
      } else if (HUB_ROUTE_NAMES.has(route.name) && !initial?.hub) {
        const data = await fetchJson(`/data/hub/${hubSlugForRoute(route)}.json`)
        if (alive && data) setPageState(prev => ({ ...(prev || {}), route, hub: data, buildDate: data.buildDate }))
      }
    }
    load()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function navigate(path) {
    if (typeof window === 'undefined') return
    window.location.assign(withBase(path))
  }

  function handleSearch(id) {
    const cveId = (id || '').trim().toUpperCase()
    if (!isValidCveId(cveId)) return
    navigate(`/cve/${cveId}/`)
  }

  function handleNavigate(viewOrPath) {
    const path = VIEW_PATHS[viewOrPath] || viewOrPath
    navigate(path)
  }

  function handleBack() {
    if (typeof window === 'undefined') return
    if (window.history.length > 1) window.history.back()
    else navigate('/')
  }

  function handleReset() {
    navigate('/')
  }

  // Global keyboard shortcuts: / focus search · Esc home · b batch ·
  // c compare · k KEV feed · Ctrl/Cmd+K command palette.
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const el = document.activeElement
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (typing || paletteOpen) return
      if (document.querySelector('[aria-modal="true"]')) return

      if (e.key === '/') {
        e.preventDefault()
        if (route.name === ROUTE_NAMES.HOME) {
          document.getElementById('cve-input')?.focus()
        } else {
          navigate('/')
        }
      } else if (e.key === 'Escape') {
        if (route.name !== ROUTE_NAMES.HOME) navigate('/')
      } else if (e.key.toLowerCase() === 'b') {
        navigate('/batch/')
      } else if (e.key.toLowerCase() === 'c') {
        navigate('/compare/')
      } else if (e.key.toLowerCase() === 'k') {
        navigate('/kev/')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [route.name, paletteOpen])

  const paletteActions = useMemo(() => {
    const actions = [
      { id: 'nav-home', label: 'Go to Search', hint: 'home', run: () => navigate('/') },
      { id: 'nav-cve-index', label: 'Browse CVE directory', hint: 'cve', run: () => navigate('/cve/') },
      { id: 'nav-batch', label: 'Batch Analysis', hint: 'batch', run: () => navigate('/batch/') },
      { id: 'nav-compare', label: 'Compare CVEs', hint: 'compare', run: () => navigate('/compare/') },
      { id: 'nav-kev', label: 'CISA KEV catalog feed', hint: 'kev', run: () => navigate('/kev/') },
      { id: 'nav-guides', label: 'Vulnerability guides', hint: 'guides', run: () => navigate('/guides/') },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        hint: 'theme',
        run: () => setTheme(t => (t === 'dark' ? 'light' : 'dark')),
      },
    ]
    for (const id of memory.recents) {
      actions.push({ id: `recent-${id}`, label: id, hint: 'recent', run: () => handleSearch(id) })
    }
    for (const id of memory.pins) {
      actions.push({ id: `pin-${id}`, label: id, hint: 'pinned', run: () => handleSearch(id) })
    }
    return actions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memory, theme])

  const errorInfo = dataStatus.error ? describeApiError(dataStatus.error) : null
  const headerView = ['batch', 'compare', 'kev'].includes(route.name) ? route.name : 'home'

  return (
    <div className="min-h-screen text-gray-200 flex flex-col">
      <SiteBackground theme={theme} />

      <DisclaimerModal />
      <Header
        view={headerView}
        onNavigate={handleNavigate}
        onSearchCve={handleSearch}
        theme={theme}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main className="above-scene flex-1 max-w-4xl xl:max-w-6xl mx-auto w-full px-4 py-8">
        {route.name !== ROUTE_NAMES.HOME && (
          <button
            onClick={handleBack}
            className="btn-ghost mb-5 flex items-center gap-1.5"
          >
            ← Back
          </button>
        )}

        {[ROUTE_NAMES.CVE, ROUTE_NAMES.KEV, ROUTE_NAMES.BATCH, ROUTE_NAMES.COMPARE].includes(route.name) && (
          <Breadcrumbs items={meta.breadcrumbs} />
        )}

        <div key={route.path} className="animate-view-in">
          <div>
            {route.name === ROUTE_NAMES.HOME && (
              <>
                <div className="flex gap-6 items-start">
                  <div className="hidden md:block shrink-0 card-flat !p-3">
                    <BranchedMenu
                      items={[
                        {
                          label: 'Explore',
                          children: [
                            { value: 'home', label: 'Search' },
                            { value: 'batch', label: 'Batch Analysis' },
                            { value: 'compare', label: 'Compare CVEs' },
                            { value: 'kev', label: 'KEV Catalog' },
                          ],
                        },
                        {
                          label: 'Resources',
                          children: [
                            { value: 'nvd', label: 'NVD Database' },
                            { value: 'mitre', label: 'MITRE ATT&CK' },
                            { value: 'cisa', label: 'CISA KEV' },
                          ],
                        },
                      ]}
                      defaultOpen={[0]}
                      defaultActive="home"
                      onSelect={(value) => {
                        if (value === 'home' || value === 'batch' || value === 'compare' || value === 'kev') {
                          handleNavigate(value)
                        } else if (value === 'nvd') {
                          window.open('https://nvd.nist.gov/', '_blank', 'noopener,noreferrer')
                        } else if (value === 'mitre') {
                          window.open('https://attack.mitre.org/', '_blank', 'noopener,noreferrer')
                        } else if (value === 'cisa') {
                          window.open('https://www.cisa.gov/known-exploited-vulnerabilities-catalog', '_blank', 'noopener,noreferrer')
                        }
                      }}
                      color={theme === 'light' ? '#1f2328' : '#c9d1d9'}
                      accentColor={theme === 'light' ? '#0969da' : '#58a6ff'}
                      lineColor={theme === 'light' ? '#d0d7de' : '#30363d'}
                      width={216}
                      rowHeight={40}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <InputForm onSubmit={handleSearch} loading={false} theme={theme} />

                    {(memory.pins.length > 0 || memory.recents.length > 0) && (
                      <div className="card-flat px-5 py-4 space-y-3 mt-4">
                        {memory.pins.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="section-label">Pinned this tab</span>
                              <button
                                onClick={clearPins}
                                className="text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
                              >
                                Clear
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {memory.pins.map(id => (
                                <a
                                  key={id}
                                  href={withBase(`/cve/${id}/`)}
                                  className="pill font-mono text-xs text-gray-200 hover:border-[#484f58] transition-colors"
                                >
                                  {id}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                        {memory.recents.length > 0 && (
                          <div>
                            <span className="section-label block mb-2">Recent searches</span>
                            <div className="flex flex-wrap gap-1.5">
                              {memory.recents.map(id => (
                                <a
                                  key={id}
                                  href={withBase(`/cve/${id}/`)}
                                  className="pill font-mono text-xs text-[#8b949e] hover:text-gray-200 hover:border-[#484f58] transition-colors"
                                >
                                  {id}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <LatestIntel onSelectCve={handleSearch} onOpenKev={() => handleNavigate('kev')} />
                  </div>
                </div>
                <HomeSeo home={pageState?.home} />
              </>
            )}

            {route.name === ROUTE_NAMES.CVE && (
              <div aria-live="polite">
                {dataStatus.loading && <SkeletonResults />}

                {dataStatus.error && !dataStatus.loading && (
                  <div className="card border-red-500/40 bg-red-500/[0.06] animate-fade-up mb-5" role="alert">
                    <h1 className="font-semibold text-red-400 text-sm mb-1">{errorInfo.title}</h1>
                    <p className="text-gray-400 text-sm">{dataStatus.error.message}</p>
                    <p className="text-gray-500 text-xs mt-1">{errorInfo.hint}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        onClick={() => runSearch(route.cveId)}
                        className="btn-primary !py-1.5 text-xs"
                      >
                        Retry
                      </button>
                      <button onClick={handleReset} className="btn-ghost !py-1.5 text-xs">
                        New search
                      </button>
                    </div>
                  </div>
                )}

                {cveData && !dataStatus.loading && (
                  <>
                    <div id="results" className="xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-5 xl:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-4">
                          <a href={withBase('/')} className="btn-ghost">
                            ← New search
                          </a>
                          <button
                            onClick={() => window.print()}
                            className="btn-ghost"
                            title="Print or save this advisory as PDF"
                          >
                            Print / PDF
                          </button>
                        </div>

                        <VulnerabilityCard cve={cveData} delayMs={0} />

                        {guide && (
                          <Suspense fallback={<LoadingSpinner message="Loading guide…" />}>
                            <ExploitationGuide
                              guide={guide}
                              initialTemplate={pageState?.nucleiTemplate || null}
                            />
                          </Suspense>
                        )}

                        <a href={withBase('/')} className="btn-ghost mt-6 mb-2 inline-flex">
                          ← Back to home
                        </a>
                      </div>

                      <div className="xl:sticky xl:top-[72px] xl:self-start">
                        {cveData.risk && <RiskScoreCard risk={cveData.risk} delayMs={100} />}
                        <ExploitabilityCard cve={cveData} delayMs={200} />
                      </div>
                    </div>

                    <SeoContent
                      cve={cveData}
                      guide={pageState?.seoGuide || guide}
                      relatedCves={pageState?.relatedCves || []}
                      buildDate={pageState?.buildDate || null}
                    />
                  </>
                )}
              </div>
            )}

            {route.name === ROUTE_NAMES.KEV && (
              <KevFeedView
                onSelectCve={handleSearch}
                initialEntries={pageState?.kevEntries || null}
                total={pageState?.kevTotal || null}
              />
            )}

            {route.name === ROUTE_NAMES.BATCH && (
              <>
                <BatchView onSelect={handleSearch} />
                <ToolInfo variant="batch" />
              </>
            )}

            {route.name === ROUTE_NAMES.COMPARE && (
              <>
                <CompareView onReset={handleReset} />
                <ToolInfo variant="compare" />
              </>
            )}

            {HUB_ROUTE_NAMES.has(route.name) && <HubView hub={pageState?.hub} route={route} />}

            {route.name === ROUTE_NAMES.GUIDES && <GuidesIndexView />}

            {route.name === ROUTE_NAMES.GUIDE && <GuideArticleView guide={getGuide(route.slug)} />}

            {STATIC_ROUTE_NAMES.has(route.name) && <StaticPageView page={SITE_PAGES[route.name]} />}

            {route.name === ROUTE_NAMES.NOT_FOUND && <NotFoundView />}
          </div>
        </div>
      </main>

      <div className="above-scene">
        <Footer />
      </div>

      <CommandPalette
        key={String(paletteOpen)}
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        actions={paletteActions}
      />
    </div>
  )
}
