import { useStadiumView } from '../stadium/state'
import { useEffect, useRef } from 'react'
import { useStore } from '../state/store'
import { t, fmtDate } from '../i18n/strings'
import { STATIONS, STATION_ITEM, graduateOf, nowMs, resolveDestination, riyadhTime, stationState, todayStation } from '../logic/stations'
import { DETAIL_LABELS, viewStation } from '../logic/localize'
import { selectStation } from '../logic/actions'
import { walker } from '../nav/navigator'
import { NODES } from '../data/campus'
import { COLLEGES } from '../data/colleges'
import { Icon } from './Icon'

/**
 * Bottom sheet for one station. Order of content answers the graduate's questions:
 * what to do now → what to bring → when / deadline → details for you → next action.
 * Escape and the phone's back button close it.
 */
export function StationSheet() {
  const id = useStore((s) => s.sheetStationId)
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const navStatus = useStore((s) => s.navStatus)
  const openSheet = useStore((s) => s.openSheet)
  const toggleComplete = useStore((s) => s.toggleComplete)
  const headRef = useRef<HTMLHeadingElement>(null)
  const pushed = useRef(false)

  // back button / Escape support
  useEffect(() => {
    if (!id) return
    if (!pushed.current) {
      history.pushState({ gmSheet: true }, '')
      pushed.current = true
    }
    const onPop = () => {
      pushed.current = false
      useStore.getState().openSheet(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('keydown', onKey)
    headRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('keydown', onKey)
    }
  }, [id])

  const close = () => {
    if (pushed.current) {
      pushed.current = false
      history.back() // popstate closes the sheet
      useStore.getState().openSheet(null)
    } else openSheet(null)
  }

  if (!id || !profile) return null
  const station = STATIONS.find((s) => s.id === id)
  if (!station) return null
  const v = viewStation(station, lang, profile.gender)
  const now = nowMs(dateOverride)
  const state = stationState(station, now, completed, todayStation(now))
  const resolved = resolveDestination(id, profile)
  const grad = graduateOf(profile)
  const isDone = completed.includes(id)
  const atPlace = resolved ? Math.hypot(walker.state.x - NODES[resolved.node].x, walker.state.z - NODES[resolved.node].z) < 1 : false
  const idx = STATIONS.findIndex((s) => s.id === id)
  const next = STATIONS[idx + 1]
  const prev = STATIONS[idx - 1]
  const stateKey = { done: 'stateDone', today: 'stateToday', open: 'stateOpen', upcoming: 'stateUpcoming', closed: 'stateClosed' } as const

  const personal: { label: string; value: string }[] = []
  if (v.details) {
    for (const [k, val] of Object.entries(v.details)) {
      if (k === 'not_allowed') continue
      personal.push({ label: DETAIL_LABELS[k]?.[lang] ?? k, value: Array.isArray(val) ? val.join('، ') : val })
    }
  }
  if (grad) {
    if (id === 'gown-schedule') personal.push({ label: t(lang, 'pickupDay'), value: fmtDate(riyadhTime(`${grad.gown_pickup_date}T08:30`), lang, false) })
    if (id === 'invitations') personal.push({ label: t(lang, 'tickets'), value: String(grad.guest_tickets) })
    if (id === 'seating')
      personal.push(
        { label: t(lang, 'zone'), value: resolved?.dest.label[lang] ?? grad.seat_zone },
        { label: t(lang, 'row'), value: String(grad.seat_row) },
        { label: t(lang, 'seatNo'), value: String(grad.seat_number) },
      )
    if (id === 'rehearsal' || id === 'certificate')
      personal.push({ label: t(lang, 'marchOrder'), value: `${grad.march_group} · ${COLLEGES[profile.college][lang === 'ar' ? 'ar' : 'en']} #${grad.college_order_in_march}` })
  }
  const notAllowed = (v.details?.not_allowed as string[] | undefined) ?? []

  const walking = navStatus === 'moving' && useStore.getState().destStationId === id

  return (
    <section className="sheet" role="dialog" aria-modal="false" aria-labelledby="sheet-title">
      <div className="sheet__grab" aria-hidden="true" />
      <header className="sheet__head">
        <span className={`badge badge--${state}`}>{isDone ? <Icon name="check" size={18} /> : station.order}</span>
        <div className="sheet__titles">
          <p className="eyebrow">
            {t(lang, stateKey[state])}
            {resolved && <> · {resolved.dest.label[lang]}</>}
          </p>
          <h2 id="sheet-title" ref={headRef} tabIndex={-1}>
            {v.title}
          </h2>
          <p className="muted">{v.question}</p>
        </div>
        <button type="button" className="icon-btn icon-btn--flat" onClick={close} aria-label={t(lang, 'close')}>
          <Icon name="close" />
        </button>
      </header>

      <div className="sheet__body">
        {resolved?.dest.approx && (
          <p className="note note--warn">
            <Icon name="alert" size={18} /> {t(lang, 'approx')}
          </p>
        )}
        {!resolved && (
          <p className="note">
            <Icon name="info" size={18} /> {t(lang, 'onlineStep')}
          </p>
        )}

        <h3>
          <Icon name="check" size={18} /> {t(lang, 'whatNow')}
        </h3>
        <p>{v.summary}</p>
        <ol className="steps">
          {v.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>

        <h3>
          <Icon name="bag" size={18} /> {t(lang, 'bring')}
        </h3>
        {v.bring.length ? (
          <ul className="bring">
            {v.bring.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t(lang, 'nothingToBring')}</p>
        )}

        <h3>
          <Icon name="clock" size={18} /> {t(lang, 'when')}
        </h3>
        <dl className="kv">
          <dt>{t(lang, 'opens')}</dt>
          <dd>{fmtDate(riyadhTime(station.opens_at), lang)}</dd>
          <dt>{t(lang, 'closes')}</dt>
          <dd>{fmtDate(riyadhTime(station.closes_at), lang)}</dd>
          {v.deadlineAt && (
            <>
              <dt className="kv__hot">{v.deadlineLabel ?? t(lang, 'nextDeadline')}</dt>
              <dd className="kv__hot">{fmtDate(riyadhTime(v.deadlineAt), lang)}</dd>
            </>
          )}
        </dl>

        {personal.length > 0 && (
          <>
            <h3>
              <Icon name="user" size={18} /> {t(lang, 'forYou')}
            </h3>
            <dl className="kv">
              {personal.map((p, i) => (
                <div key={i} className="kv__row">
                  <dt>{p.label}</dt>
                  <dd>{p.value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        {(notAllowed.length > 0 || v.rules.length > 0) && (
          <>
            <h3>
              <Icon name="alert" size={18} /> {notAllowed.length ? t(lang, 'notAllowed') : t(lang, 'rules')}
            </h3>
            <ul className="rules">
              {[...notAllowed, ...v.rules].map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </>
        )}
        {v.note && <p className="note">{v.note}</p>}
        {v.links.length > 0 && (
          <p className="links">
            {v.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
                <Icon name="link" size={16} /> {l.label}
              </a>
            ))}
          </p>
        )}
        {resolved && (
          <p className="fine">
            {t(lang, 'source')}: {resolved.dest.source}
          </p>
        )}
      </div>

      <footer className="sheet__foot">
        <p className="eyebrow sheet__next-label">{t(lang, 'nextAction')}</p>
        <div className="sheet__actions">
          {id === 'seating' && <button className="btn btn--primary" onClick={() => useStadiumView.getState().show()}>{lang === 'ar' ? 'استكشف المقاعد ثلاثية الأبعاد' : 'Explore 3D seats'}</button>}
          {resolved && !atPlace && !isDone && (
            <button type="button" className="btn btn--primary" onClick={() => selectStation(id)} disabled={walking}>
              <Icon name="walk" /> {t(lang, 'goHere')}
            </button>
          )}
          <button
            type="button"
            className={`btn ${isDone ? 'btn--ghost' : resolved && !atPlace ? 'btn--secondary' : 'btn--primary'}`}
            onClick={() => toggleComplete(id, STATION_ITEM[id])}
            aria-pressed={isDone}
          >
            <Icon name="check" /> {isDone ? t(lang, 'markUndone') : t(lang, 'markDone')}
          </button>
          {(id === 'invitations' || (isDone && STATION_ITEM[id])) && (
            <button type="button" className={`btn ${id === 'invitations' && !isDone ? 'btn--primary' : 'btn--secondary'}`} onClick={() => useStore.getState().openLocker()}>
              <Icon name="locker" /> {t(lang, 'openLocker')}
            </button>
          )}
          {isDone && next && (
            <button type="button" className="btn btn--primary" onClick={() => openSheet(next.id)}>
              {t(lang, 'nextStation')} <Icon name="arrowNext" />
            </button>
          )}
        </div>
        <nav className="sheet__nav" aria-label={t(lang, 'stations')}>
          <button type="button" className="btn btn--ghost btn--sm" disabled={!prev} onClick={() => prev && openSheet(prev.id)}>
            <Icon name="arrowPrev" size={16} /> {t(lang, 'prevStation')}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" disabled={!next} onClick={() => next && openSheet(next.id)}>
            {t(lang, 'nextStation')} <Icon name="arrowNext" size={16} />
          </button>
        </nav>
      </footer>
    </section>
  )
}
