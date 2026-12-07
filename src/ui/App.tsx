import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { Hud } from './Hud'
import { StationSheet } from './StationSheet'
import { StationList } from './StationList'
import { Menu } from './Menu'
import { Onboarding } from './Onboarding'
import { Toasts, LiveRegion } from './Toasts'
import { Celebration } from './Celebration'
import { TabBar } from './TabBar'
import { EventsView } from './events/EventsView'
import { webglAvailable } from '../logic/webgl'
import { useReducedMotion } from '../logic/useMotionPref'

// the 3D bundle (three + r3f) loads in parallel with the UI and never blocks the station list
const Experience = lazy(() => import('../scene/Experience').then((m) => ({ default: m.Experience })))

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error('[GradMate] 3D scene failed', e)
    useStore.getState().setWebglFailed(true)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function App() {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const webglFailed = useStore((s) => s.webglFailed)
  const stadiumFallback = useStore((s) => s.stadiumFallback)
  const tab = useStore((s) => s.tab)
  const [editing, setEditing] = useState(false)
  const [gl] = useState(webglAvailable)
  const reduced = useReducedMotion()

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = `${t(lang, 'appName')} · ${t(lang, 'batch')}`
  }, [lang])

  useEffect(() => {
    if (!gl) useStore.getState().setWebglFailed(true)
  }, [gl])

  const no3d = !gl || webglFailed

  return (
    <div className={`app app--tabs app--tab-${profile && !editing ? tab : 'map'}${no3d ? ' app--no3d' : ''}${reduced ? ' app--reduced' : ''}`}>
      <a className="skip-link" href="#station-list" onClick={() => useStore.getState().setListOpen(true)}>
        {t(lang, 'skipToList')}
      </a>
      {!no3d && (
        <SceneBoundary>
          <Suspense fallback={<div className="loading">{t(lang, 'loading')}</div>}>
            <Experience />
          </Suspense>
        </SceneBoundary>
      )}
      {no3d && (
        <>
          <div className="nogl" aria-hidden="true" />
          <div className="banner banner--nogl" role="status">
            {t(lang, 'webglFail')}
          </div>
        </>
      )}
      {stadiumFallback && <div className="banner" role="status">{t(lang, 'stadiumFallback')}</div>}

      {profile && !editing && (
        <>
          {/* map UI only renders on the map tab; the 3D scene above stays mounted on both */}
          {tab === 'map' && (
            <>
              <Hud onEditProfile={() => setEditing(true)} />
              <StationList forceOpen={no3d} />
              <StationSheet />
            </>
          )}
          <EventsView active={tab === 'events'} onEditProfile={() => setEditing(true)} />
          <TabBar />
          <Menu onEditProfile={() => setEditing(true)} />
          <Celebration />
        </>
      )}
      {(!profile || editing) && <Onboarding onDone={() => setEditing(false)} editing={editing} />}
      <Toasts />
      <LiveRegion />
    </div>
  )
}
