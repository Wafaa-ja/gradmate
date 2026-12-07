import { useEffect, useRef } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { STATIONS, nowMs, resolveDestination, stationState, todayStation } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { selectStation } from '../logic/actions'
import { Icon } from './Icon'

const PHASES = ['قبل الحفل', 'البروفة والوصول', 'داخل الاستاد وبعده'] as const
const PHASE_KEY = ['phase1', 'phase2', 'phase3'] as const

/**
 * The station list: the non-map way to reach every station (also the whole UI when WebGL is
 * unavailable). Each row walks there (or opens an online step); "details" opens the sheet only.
 */
export function StationList({ forceOpen }: { forceOpen: boolean }) {
  const open = useStore((s) => s.listOpen) || forceOpen
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const dest = useStore((s) => s.destStationId)
  const navStatus = useStore((s) => s.navStatus)
  const headRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!open || forceOpen) return
    headRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useStore.getState().setListOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, forceOpen])

  if (!open) return null
  const now = nowMs(dateOverride)
  const today = todayStation(now)
  const stateKey = { done: 'stateDone', today: 'stateToday', open: 'stateOpen', upcoming: 'stateUpcoming', closed: 'stateClosed' } as const

  return (
    <section id="station-list" className={`drawer${forceOpen ? ' drawer--static' : ''}`} aria-labelledby="list-title">
      <header className="drawer__head">
        <h2 id="list-title" ref={headRef} tabIndex={-1}>
          {t(lang, 'stations')}
        </h2>
        <span className="muted">{t(lang, 'progress', { n: completed.length, total: STATIONS.length })}</span>
        {!forceOpen && (
          <button type="button" className="icon-btn icon-btn--flat" onClick={() => useStore.getState().setListOpen(false)} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        )}
      </header>
      <div className="drawer__body">
        {PHASES.map((ph, pi) => (
          <div key={ph} className="phase">
            <h3 className="phase__title">{t(lang, PHASE_KEY[pi])}</h3>
            <ol className="rows">
              {STATIONS.filter((s) => s.phase === ph).map((s) => {
                const v = viewStation(s, lang, profile.gender)
                const st = stationState(s, now, completed, today)
                const r = resolveDestination(s.id, profile)
                const going = dest === s.id && navStatus === 'moving'
                return (
                  <li key={s.id} className={`row row--${st}`}>
                    <button type="button" className="row__main" onClick={() => selectStation(s.id)} aria-describedby={`row-${s.id}-meta`}>
                      <span className={`badge badge--${st}`}>{st === 'done' ? <Icon name="check" size={16} /> : s.order}</span>
                      <span className="row__txt">
                        <strong>{v.title}</strong>
                        <span id={`row-${s.id}-meta`} className="muted">
                          {t(lang, stateKey[st])} · {r ? r.dest.label[lang] : t(lang, 'onlineStep')}
                          {r?.dest.approx && ` · ${t(lang, 'approxBadge')}`}
                        </span>
                      </span>
                      <span className="row__go" aria-hidden="true">
                        {/* online-only stations get no icon here: the info button beside the row already covers them */}
                        {going ? <span className="travel__dot" /> : r && !forceOpen ? <Icon name="walk" /> : null}
                      </span>
                    </button>
                    <button type="button" className="icon-btn icon-btn--flat row__info" onClick={() => useStore.getState().openSheet(s.id)} aria-label={`${v.title} — ${t(lang, 'whatNow')}`}>
                      <Icon name="info" />
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
        <p className="fine">{t(lang, 'disclaimer')}</p>
      </div>
    </section>
  )
}
