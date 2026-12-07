import { useEffect, useRef } from 'react'
import { useStore } from '../../state/store'
import { t, fmtDate } from '../../i18n/strings'
import { CAL_ITEMS, eventStatus } from '../../logic/events'
import { viewStation } from '../../logic/localize'
import { personalDetails } from '../../logic/personal'
import { ShareSeatButton } from '../ShareSeatButton'
import { AddToCalendar, ClosingSoon } from '../MissionDeadline'
import { STATION_ITEM, nowMs, resolveDestination, riyadhTime, hasOpened } from '../../logic/stations'
import { viewOnMap } from '../../logic/actions'
import { Icon } from '../Icon'
import { STATUS_KEY, fmtTime } from './format'

/**
 * Event details, opened from a calendar row. Content comes from the same station record and the
 * same helpers as the map's station sheet (viewStation, personalDetails); the primary action is
 * "View on Map", which hands over to the map and its existing sheet. Online-only steps get their
 * links instead. Escape, the scrim and the phone's back button close it.
 */
export function EventSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const toggleComplete = useStore((s) => s.toggleComplete)
  const headRef = useRef<HTMLHeadingElement>(null)
  const pushed = useRef(false)

  useEffect(() => {
    if (!id) return
    if (!pushed.current) {
      history.pushState({ gmEvent: true }, '')
      pushed.current = true
    }
    const onPop = () => {
      pushed.current = false
      onClose()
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  /** close without leaving a stale history entry behind */
  const close = () => {
    if (pushed.current) {
      pushed.current = false
      history.back()
    }
    onClose()
  }

  if (!id || !profile) return null
  const item = CAL_ITEMS.find((i) => i.id === id)
  if (!item) return null
  const s = item.station
  const v = viewStation(s, lang, profile.gender)
  const status = eventStatus(item, nowMs(dateOverride), completed)
  const resolved = resolveDestination(id, profile)
  const { rows, notAllowed } = personalDetails(s, v, lang, profile)
  const isDone = completed.includes(id)
  const notYet = !isDone && !hasOpened(s, nowMs(dateOverride))
  const location = resolved ? resolved.dest.label[lang] : v.location || t(lang, 'online')

  const goToMap = () => {
    // Close first, then hand over to the map once our history entry is gone, so the station
    // sheet the map may open right away never receives this sheet's popstate.
    if (pushed.current) {
      pushed.current = false
      window.addEventListener('popstate', () => viewOnMap(id), { once: true })
      history.back()
      onClose()
      return
    }
    onClose()
    viewOnMap(id)
  }

  return (
    <div className="esheet-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <section className="esheet" role="dialog" aria-modal="true" aria-labelledby="esheet-title">
        <div className="esheet__grab" aria-hidden="true" />
        <header className="esheet__head">
          <p className={`esheet__eyebrow esheet__eyebrow--${status}`}>
            {t(lang, item.kind === 'task' ? 'kindTask' : 'kindEvent')} · {t(lang, STATUS_KEY[status])}
            {item.online && <> · {t(lang, 'online')}</>}
          </p>
          <button type="button" className="ehead__btn" onClick={close} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        </header>

        <div className="esheet__body">
          <h2 id="esheet-title" ref={headRef} tabIndex={-1} className="esheet__title">
            {v.title}
          </h2>
          <p className="esheet__q">{v.question}</p>

          <dl className="efacts">
            <div>
              <dt>{t(lang, 'opens')}</dt>
              <dd>{fmtDate(item.start, lang)}</dd>
            </div>
            <div>
              <dt>{t(lang, 'closes')}</dt>
              <dd>{fmtDate(item.end, lang)}</dd>
            </div>
            {item.keyMoment && (
              <div>
                <dt>{t(lang, 'keyMoment')}</dt>
                <dd>
                  {fmtDate(item.keyMoment.start, lang)}
                  {item.keyMoment.end && ` – ${fmtTime(item.keyMoment.end, lang)}`}
                </dd>
              </div>
            )}
            {v.deadlineAt && (
              <div className="is-hot">
                <dt>{v.deadlineLabel ?? t(lang, 'nextDeadline')}</dt>
                <dd>{fmtDate(riyadhTime(v.deadlineAt), lang)}</dd>
              </div>
            )}
            <div>
              <dt>{t(lang, 'locationLbl')}</dt>
              <dd>{location}</dd>
            </div>
          </dl>
          <ClosingSoon station={s} now={nowMs(dateOverride)} done={isDone} lang={lang} />
          {!isDone && <AddToCalendar station={s} title={v.title} location={location} now={nowMs(dateOverride)} lang={lang} />}

          {resolved?.dest.approx && <p className="enote">{t(lang, 'approx')}</p>}
          {item.online && <p className="enote">{v.links.length ? t(lang, 'onlineAction') : t(lang, 'onlineNoLink')}</p>}

          <h3>{t(lang, 'description')}</h3>
          <p>{v.summary}</p>

          <h3>{t(lang, 'instructions')}</h3>
          <ol className="elist">
            {v.steps.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>

          <h3>{t(lang, 'bring')}</h3>
          {v.bring.length ? (
            <ul className="elist">
              {v.bring.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          ) : (
            <p className="esheet__muted">{t(lang, 'nothingToBring')}</p>
          )}

          {rows.length > 0 && (
            <>
              <h3>{t(lang, 'forYou')}</h3>
              <dl className="efacts">
                {rows.map((p, i) => (
                  <div key={i}>
                    <dt>{p.label}</dt>
                    <dd>{p.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {(notAllowed.length > 0 || v.rules.length > 0) && (
            <>
              <h3>{notAllowed.length ? t(lang, 'notAllowed') : t(lang, 'rules')}</h3>
              <ul className="elist">
                {[...notAllowed, ...v.rules].map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </>
          )}
          {v.note && <p className="enote">{v.note}</p>}
        </div>

        <footer className="esheet__foot">
          {id === 'seating' && <ShareSeatButton className="ebtn" />}
          {!item.online && resolved && (
            <button type="button" className="ebtn ebtn--primary" onClick={goToMap}>
              {t(lang, 'viewOnMap')}
            </button>
          )}
          {item.online &&
            v.links.map((l, i) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={`ebtn${i === 0 ? ' ebtn--primary' : ''}`}>
                {t(lang, 'openLink', { label: l.label })}
              </a>
            ))}
          <button
            type="button"
            className={`ebtn${!isDone && item.online && !v.links.length ? ' ebtn--primary' : ''}`}
            onClick={() => toggleComplete(id, STATION_ITEM[id])}
            aria-pressed={isDone}
            disabled={notYet}
          >
            {isDone ? t(lang, 'markUndone') : t(lang, 'markDone')}
          </button>
          {notYet && <p className="enote">{t(lang, 'notYet', { date: fmtDate(riyadhTime(s.opens_at), lang) })}</p>}
        </footer>
      </section>
    </div>
  )
}
