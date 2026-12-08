import { useStadiumView } from '../stadium/state'
import { Component, Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { Hud } from './Hud'
import { StationSheet } from './StationSheet'
import { StationList } from './StationList'
import { Menu } from './Menu'
import { Onboarding } from './Onboarding'
import { Landing, CeremonyPicture } from './Landing'
import { SCENE_READY } from '../scene/sceneReady'
import { Toasts, LiveRegion } from './Toasts'
import { Celebration } from './Celebration'
import { Locker } from '../locker/Locker'
import { LettersPage } from '../letters/LettersPage'
import { TabBar } from './TabBar'
import { EventsView } from './events/EventsView'
import { OfflineBanner } from './OfflineBanner'
import { NoticePopup } from '../notify/NoticePopup'
import { Tour } from './Tour'
import { readSeatHash } from '../logic/shareSeat'
import { webglAvailable } from '../logic/webgl'
import { useReducedMotion } from '../logic/useMotionPref'

const SharedSeat = lazy(() => import('../stadium/SharedSeat'))

// the 3D bundle (three + r3f) loads in parallel with the UI and never blocks the station list
const StadiumExplorer = lazy(() => import('../stadium/StadiumExplorer'))
const Experience = lazy(() => import('../scene/Experience').then((m) => ({ default: m.Experience })))

/**
 * Catches a 3D scene that throws while it builds. Right after sign-in the scene, its models and the
 * stadium all load at once and one of them can fail the first time (slow network, a busy GPU), which
 * used to leave the map off until a page refresh. So it rebuilds the scene by itself (twice, a moment
 * apart) and only then shows the "3D unavailable" banner.
 */
const SCENE_RETRIES = 2
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean; attempt: number }> {
  state = { failed: false, attempt: 0 }
  private timer = 0
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error('[GradMate] 3D scene failed', e)
    if (this.state.attempt < SCENE_RETRIES) {
      this.timer = window.setTimeout(() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 })), 800 * (this.state.attempt + 1))
    } else {
      useStore.getState().setWebglFailed(true)
    }
  }
  componentWillUnmount() {
    window.clearTimeout(this.timer)
  }
  render() {
    // a new key per attempt: the scene is built again from scratch, with a fresh WebGL context
    return this.state.failed ? null : <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
  }
}

export function App() {
  // a seat link from a graduate opens its own page: the family needs no sign-in
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onHash = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const shared = readSeatHash(hash)
  const stadiumOpen = useStadiumView(s => s.open)
  const dayOn = useStore((s) => s.day !== null)
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const webglFailed = useStore((s) => s.webglFailed)
  const stadiumFallback = useStore((s) => s.stadiumFallback)
  const tab = useStore((s) => s.tab)
  const [editing, setEditing] = useState(false)
  // signed in from the landing in this visit: the ceremony picture stays as a curtain until the map has drawn
  const [curtain, setCurtain] = useState(() => !useStore.getState().profile)
  const hideCurtain = useCallback(() => setCurtain(false), [])
  const [gl, setGl] = useState(webglAvailable)
  // bumped by "Try again" on the no-3D banner: rebuilds the scene with a fresh WebGL context
  const [sceneKey, setSceneKey] = useState(0)
  const reduced = useReducedMotion()
  // the low graphics setting also drops the blur behind glass surfaces
  const lite = useStore((s) => s.settings.quality === 'low')

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.title = `${t(lang, 'appName')} · ${t(lang, 'batch')}`
  }, [lang])

  useEffect(() => {
    if (!gl) useStore.getState().setWebglFailed(true)
  }, [gl])

  // The map lost its WebGL context (or failed to build) right after sign-in and did not get it back:
  // rebuild it with a fresh context by itself, twice, before leaving the "3D unavailable" banner up.
  const autoRetries = useRef(0)
  useEffect(() => {
    if (!webglFailed || !gl || autoRetries.current >= 2) return
    const id = setTimeout(() => {
      autoRetries.current += 1
      setSceneKey((k) => k + 1)
      useStore.getState().setWebglFailed(false)
    }, 1000)
    return () => clearTimeout(id)
  }, [webglFailed, gl])

  const no3d = !gl || webglFailed

  // The landing is only a picture. The map scene's code is downloaded in the background while it
  // shows, but built only after sign-in, so typing never stutters.
  useEffect(() => {
    if (profile || no3d) return
    const id = setTimeout(() => void import('../scene/Experience'), 1200)
    return () => clearTimeout(id)
  }, [profile, no3d])

  // a newly collected item: let the celebration play, then cut to the closet where it lands
  const lockerNew = useStore((s) => s.lockerNew)
  useEffect(() => {
    if (!lockerNew || tab === 'closet') return
    const id = setTimeout(() => useStore.getState().openLocker(lockerNew), 1500)
    return () => clearTimeout(id)
  }, [lockerNew, tab])

  if (shared) {
    return (
      <div className="app">
        <Suspense fallback={<div className="loading">{t(lang, 'loading')}</div>}>
          <SharedSeat
            seat={shared}
            onClose={() => {
              history.replaceState(null, '', window.location.pathname + window.location.search)
              setHash('')
            }}
          />
        </Suspense>
        <OfflineBanner />
        <Toasts />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className={`app${reduced ? ' app--reduced' : ''}${lite ? ' app--lite' : ''}`}>
        <Landing />
        <LettersPage />
        <OfflineBanner />
        <Toasts />
        <LiveRegion />
      </div>
    )
  }

  return (
    <div className={`app app--tabs app--tab-${!editing ? tab : 'map'}${no3d ? ' app--no3d' : ''}${reduced ? ' app--reduced' : ''}${lite ? ' app--lite' : ''}`}>
      {/* A button, not a link: the list only exists once opened, so a #station-list link had no target.
          Opening the list moves focus to its heading (StationList). */}
      <button type="button" className="skip-link" onClick={() => useStore.getState().setListOpen(true)}>
        {t(lang, 'skipToList')}
      </button>
      {!no3d && (
        <SceneBoundary key={sceneKey}>
          <Suspense fallback={<div className="loading">{t(lang, 'loading')}</div>}>
            <Experience />
          </Suspense>
        </SceneBoundary>
      )}
      {no3d && (
        <>
          <div className="nogl" aria-hidden="true" />
          <div className="banner banner--nogl" role="status">
            {t(lang, 'webglFail')}{' '}
            <button
              type="button"
              className="banner__retry"
              onClick={() => {
                const ok = webglAvailable()
                setGl(ok)
                useStore.getState().setWebglFailed(!ok)
                setSceneKey((k) => k + 1)
              }}
            >
              {t(lang, 'tryAgain')}
            </button>
          </div>
        </>
      )}
      {stadiumFallback && <div className="banner" role="status">{t(lang, 'stadiumFallback')}</div>}

      {!editing && (
        <>
          {/* map UI only renders on the map tab; the 3D scene above stays mounted on every tab */}
          {tab === 'map' && (
            <>
              <Hud />
              <StationList forceOpen={no3d} />
              <StationSheet />
            </>
          )}
          <EventsView active={tab === 'events'} />
          {/* the run-through needs the whole map: the dock comes back when it ends */}
          {!dayOn && <TabBar />}
          <Menu onEditProfile={() => setEditing(true)} />
          {tab === 'closet' && <Locker />}
          <Celebration />
          {!curtain && !dayOn && <Tour />}
        </>
      )}
      {editing && <Onboarding onDone={() => setEditing(false)} editing={editing} />}
      <LettersPage />
      {curtain && <LandingCurtain wait={!no3d} onGone={hideCurtain} />}
      {stadiumOpen && <Suspense fallback={<div className="loading">{t(lang, 'loading')}</div>}><StadiumExplorer /></Suspense>}
      <OfflineBanner />
      <NoticePopup />
      <Toasts />
      <LiveRegion />
    </div>
  )
}

/**
 * The landing picture, full screen, over the map while it builds. When the map has drawn (or after a
 * safety timeout) it pushes in slightly and fades, so sign-in flows into the journey instead of cutting.
 */
function LandingCurtain({ wait, onGone }: { wait: boolean; onGone: () => void }) {
  const [leaving, setLeaving] = useState(!wait)
  useEffect(() => {
    if (!leaving) return
    // removed after the fade (also covers reduced motion, where there is no transition to wait for)
    const id = setTimeout(onGone, 1300)
    return () => clearTimeout(id)
  }, [leaving, onGone])
  useEffect(() => {
    if (leaving) return
    const go = () => setLeaving(true)
    window.addEventListener(SCENE_READY, go)
    const id = setTimeout(go, 8000)
    return () => {
      window.removeEventListener(SCENE_READY, go)
      clearTimeout(id)
    }
  }, [leaving])
  return (
    <div className={`curtain${leaving ? ' is-leaving' : ''}`} aria-hidden="true">
      <CeremonyPicture className="curtain__img" />
    </div>
  )
}
