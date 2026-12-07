import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { CEREMONY_AT, STATIONS, nowMs, resolveDestination, todayStation } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { selectStation, skipWalking, stopWalking } from '../logic/actions'
import { cameraBus } from '../scene/cameraBus'
import { COLLEGES } from '../data/colleges'
import { Icon } from './Icon'

/** Minimal HUD: progress + countdown on top, today's station and travel controls at the bottom. */
export function Hud({ onEditProfile }: { onEditProfile: () => void }) {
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
  const setSettings = useStore((s) => s.setSettings)
  const [tick, setTick] = useState(0)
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
      <header className="hud-top">
        <button type="button" className="chip chip--profile" onClick={onEditProfile} aria-label={`${t(lang, 'editProfile')}: ${profile.name || t(lang, profile.gender)}`}>
          <span className="avatar" style={{ background: COLLEGES[profile.college].color }} aria-hidden="true">
            {(profile.name || (profile.gender === 'male' ? 'خ' : 'خ')).slice(0, 1)}
          </span>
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
        <div className="hud-top__end">
          <button type="button" className="icon-btn" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })} aria-label={t(lang, 'language')} lang={lang === 'ar' ? 'en' : 'ar'}>
            <span className="icon-btn__txt">{lang === 'ar' ? 'EN' : 'ع'}</span>
          </button>
          <button type="button" className="icon-btn icon-btn--locker" onClick={() => useStore.getState().openLocker()} aria-label={t(lang, 'openLocker')} title={t(lang, 'openLocker')}>
            <Icon name="locker" />
          </button>
          <button type="button" className="icon-btn" onClick={() => useStore.getState().setMenuOpen(true)} aria-label={t(lang, 'menu')}>
            <Icon name="menu" />
          </button>
        </div>
      </header>

      {!webglFailed && (
        <div className="hud-zoom" role="group" aria-label={t(lang, 'stationMap')}>
          <button type="button" className="icon-btn" onClick={() => cameraBus.send({ type: 'zoom', factor: 0.7 })} aria-label={t(lang, 'zoomIn')}>
            <Icon name="plus" />
          </button>
          <button type="button" className="icon-btn" onClick={() => cameraBus.send({ type: 'zoom', factor: 1.4 })} aria-label={t(lang, 'zoomOut')}>
            <Icon name="minus" />
          </button>
        </div>
      )}

      {!sheetOpen && !listOpen && (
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
                <span className="today__badge">{completed.includes(today.id) ? '✓' : today.order}</span>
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
