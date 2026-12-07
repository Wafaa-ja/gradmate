import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { Hud } from './Hud'
import { StationSheet } from './StationSheet'
import { StationList } from './StationList'
import { Menu } from './Menu'
import { Onboarding } from './Onboarding'
import { Landing } from './Landing'
import { Toasts, LiveRegion } from './Toasts'
import { Celebration } from './Celebration'
import { Locker } from '../locker/Locker'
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

  // Before sign-in only the light landing stadium is built. The map scene's code is downloaded in
  // the background while the landing shows, but built only after sign-in, so typing never stutters.
  useEffect(() => {
    if (profile || no3d) return
    const id = setTimeout(() => void import('../scene/Experience'), 2500)
    return () => clearTimeout(id)
  }, [profile, no3d])

  // a newly collected item: let the celebration play, then cut to the locker where it lands
  const lockerNew = useStore((s) => s.lockerNew)
  const lockerOpen = useStore((s) => s.lockerOpen)
  useEffect(() => {
    if (!lockerNew || lockerOpen) return
    const id = setTimeout(() => useStore.getState().openLocker(lockerNew), 1500)
    return () => clearTimeout(id)
  }, [lockerNew, lockerOpen])

  if (!profile) {
    return (
      <div className={`app${reduced ? ' app--reduced' : ''}`}>
        <Landing gl={!no3d} />
        <Toasts />
        <LiveRegion />
      </div>
    )
  }

  return (
    <div className={`app${no3d ? ' app--no3d' : ''}${reduced ? ' app--reduced' : ''}`}>
      {/* A button, not a link: the list only exists once opened, so a #station-list link had no target.
          Opening the list moves focus to its heading (StationList). */}
      <button type="button" className="skip-link" onClick={() => useStore.getState().setListOpen(true)}>
        {t(lang, 'skipToList')}
      </button>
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

      {!editing && (
        <>
          <Hud onEditProfile={() => setEditing(true)} />
          <StationList forceOpen={no3d} />
          <StationSheet />
          <Menu onEditProfile={() => setEditing(true)} />
          <Locker />
          <Celebration />
        </>
      )}
      {editing && <Onboarding onDone={() => setEditing(false)} editing={editing} />}
      <Toasts />
      <LiveRegion />
    </div>
  )
}
