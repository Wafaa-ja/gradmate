import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { CEREMONY_AT, STATIONS, nowMs, resolveDestination, todayStation } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { selectStation, skipWalking, stopWalking } from '../logic/actions'
import { cameraBus } from '../scene/cameraBus'
import { COLLEGES } from '../data/colleges'
import { Icon } from './Icon'
import { stationIcon } from './stationIcon'
import { DayCta, DayPanel } from './DayPanel'

/** Minimal HUD: progress + countdown on top, today's station and travel controls at the bottom. */
export function Hud() {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const navStatus = useStore((s) => s.navStatus)
  const destLabel = useStore((s) => s.destLabel)
  const follow = useStore((s) => s.follow)
  const sheetOpen = useStore((s) => s.sheetStationId !== null)
  const listOpen = useStore((s) => s.listOpen)
  const webglFailed = useStore((s) => s.webglFailed)
  const dayOn = useStore((s) => s.day !== null)
  const [tick, setTick] = useState(0)
  // the ceremony-day button sits just under the header, whatever height the header has
  const header = useRef<HTMLElement>(null)
  const [headerH, setHeaderH] = useState(64)
  useLayoutEffect(() => {
    const el = header.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeaderH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const now = useMemo(() => nowMs(dateOverride), [dateOverride, tick])
  const today = todayStation(now)
  const todayView = viewStation(today, lang, profile.gender)
  const todayWalks = !!resolveDestination(today.id, profile)
  const days = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const countdown = days > 0 ? t(lang, 'countdown', { d: days }) : days === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')
  const done = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const moving = navStatus === 'moving'
  // "هلا بالخريج <name>" + the college, so name and college are visible on every screen (brief, p. 7)
  const greeting = t(lang, profile.gender === 'female' ? 'greetFemale' : 'greetMale', { name: profile.name.trim().split(/\s+/)[0] ?? '' }).trim()
  const college = COLLEGES[profile.college][lang === 'ar' ? 'ar' : 'en']

  return (
    <>
      <header className="hud-top" ref={header}>
        <button type="button" className="chip chip--profile" onClick={() => useStore.getState().setMenuOpen(true)} aria-haspopup="dialog" title={t(lang, 'menu')}>
          <span className="menu-avatar" aria-hidden="true">
            <span className="avatar" style={{ background: COLLEGES[profile.college].color }}>
              {(profile.name || 'خ').slice(0, 1)}
            </span>
            <span className="menu-badge">
              <Icon name="menu" size={11} />
            </span>
          </span>
          <span className="sr-only">{t(lang, 'menu')}: </span>
          <span className="chip__stack">
            <strong className="chip__greet">{greeting}</strong>
            <span className="chip__college">{college}</span>
            <span className="chip__progress" title={t(lang, 'progress', { n: done, total: STATIONS.length })}>
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${(done / STATIONS.length) * 100}%` }} />
              </span>
              <span className="chip__count">{t(lang, 'progressShort', { n: done, total: STATIONS.length })}</span>
            </span>
          </span>
        </button>
        <span className="chip chip--count" role="timer" aria-live="off">
          <Icon name="cap" /> {countdown}
        </span>
      </header>

      {!webglFailed && !dayOn && (
        <div className="hud-zoom" role="group" aria-label={t(lang, 'stationMap')}>
          <button type="button" className="icon-btn" onClick={() => cameraBus.send({ type: 'zoom', factor: 0.7 })} aria-label={t(lang, 'zoomIn')}>
            <Icon name="plus" />
          </button>
          <button type="button" className="icon-btn" onClick={() => cameraBus.send({ type: 'zoom', factor: 1.4 })} aria-label={t(lang, 'zoomOut')}>
            <Icon name="minus" />
          </button>
        </div>
      )}

      {!dayOn && !moving && !sheetOpen && !listOpen && (
        <div className="hud-daycta" style={{ top: `calc(${headerH + 20}px + var(--safe-t))` }}>
          <DayCta />
        </div>
      )}

      {dayOn && !webglFailed && (
        <div className="hud-bottom hud-bottom--day">
          {!follow && (
            <button type="button" className="pill pill--follow" onClick={() => cameraBus.send({ type: 'recenter' })}>
              <Icon name="target" /> {t(lang, 'follow')}
            </button>
          )}
          <DayPanel />
        </div>
      )}

      {!dayOn && !sheetOpen && !listOpen && (
        <div className="hud-bottom">
          {!follow && !webglFailed && (
            <button type="button" className="pill pill--follow" onClick={() => cameraBus.send({ type: 'recenter' })}>
              <Icon name="target" /> {t(lang, 'follow')}
            </button>
          )}
          {moving && (
            <div className="travel" role="status">
              <span className="travel__dot" aria-hidden="true" />
              <span className="travel__label">{t(lang, 'walkingTo', { place: destLabel ?? '' })}</span>
              <button type="button" className="btn btn--stop" onClick={stopWalking}>
                <Icon name="stop" /> {t(lang, 'stop')}
              </button>
              <button type="button" className="icon-btn icon-btn--flat travel__skip" onClick={skipWalking} aria-label={t(lang, 'skipWalk')} title={t(lang, 'skipWalk')}>
                <Icon name="skip" />
              </button>
              <button type="button" className="icon-btn icon-btn--flat travel__list" onClick={() => useStore.getState().setListOpen(true)} aria-label={t(lang, 'stations')}>
                <Icon name="list" />
              </button>
            </div>
          )}
          {!moving && (
            <div className="today">
              <button type="button" className="today__main" onClick={() => selectStation(today.id)}>
                <span className="today__badge" aria-hidden="true"><Icon name={completed.includes(today.id) ? 'check' : stationIcon(today.id)} size={20} /></span>
                <span className="today__txt">
                  <span className="eyebrow">{t(lang, 'stateToday')}</span>
                  <strong>{todayView.title}</strong>
                  <span className="muted">{todayWalks ? t(lang, 'goHere') : t(lang, 'onlineStep')}</span>
                </span>
                <Icon name={todayWalks ? 'walk' : 'info'} />
              </button>
              <button type="button" className="today__list" onClick={() => useStore.getState().setListOpen(true)} aria-label={t(lang, 'stations')}>
                <Icon name="list" />
                <span>{t(lang, 'stations')}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
