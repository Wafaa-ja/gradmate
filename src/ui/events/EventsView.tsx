import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useStore } from '../../state/store'
import { t } from '../../i18n/strings'
import {
  CAL_FIRST_DAY,
  CAL_ITEMS,
  CAL_LAST_DAY,
  completedItems,
  defaultDay,
  eventStatus,
  itemsOnDay,
  monthDays,
  riyadhDay,
  shiftMonth,
  upcomingAfter,
  type CalFilter,
  type CalItem,
} from '../../logic/events'
import { CEREMONY_AT, STATIONS, nowMs } from '../../logic/stations'
import type { Lang } from '../../data/types'
import type { Profile } from '../../state/store'
import { Icon } from '../Icon'
import { EventCard } from './EventCard'
import { EventSheet } from './EventSheet'
import { dayNum, fmtLongDate, fmtMonth, fmtShortDay, fmtWeekday, fmtWeekdayNarrow } from './format'

const FIRST_MONTH = CAL_FIRST_DAY.slice(0, 7)
const LAST_MONTH = CAL_LAST_DAY.slice(0, 7)
const noon = (d: string) => Date.parse(`${d}T12:00:00+03:00`)

/**
 * "My Events": the graduation journey as a calendar. Every row is a station from
 * stations.json (same id), so completing it here or on the map is the same progress.
 */
export function EventsView({ active, onEditProfile }: { active: boolean; onEditProfile: () => void }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const setSettings = useStore((s) => s.setSettings)

  const now = nowMs(dateOverride)
  const todayKey = riyadhDay(now)
  const startDay = useMemo(() => defaultDay(now), [dateOverride]) // eslint-disable-line react-hooks/exhaustive-deps
  const [day, setDay] = useState(startDay)
  const [month, setMonth] = useState(startDay.slice(0, 7))
  const [filter, setFilter] = useState<CalFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)

  // the demo date tool moves "today": follow it
  useEffect(() => {
    setDay(startDay)
    setMonth(startDay.slice(0, 7))
  }, [startDay])

  const onDay = itemsOnDay(day, filter)
  const upcoming = upcomingAfter(day, completed, filter).filter((i) => !onDay.includes(i))
  const doneList = completedItems(completed, filter).filter((i) => !onDay.includes(i))
  const attention = CAL_ITEMS.filter((i) => eventStatus(i, now, completed) === 'urgent')
  const doneCount = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const daysLeft = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const nextDay = CAL_ITEMS.map((i) => i.days.find((d) => d > day)).filter(Boolean).sort()[0]

  const pickDay = (d: string) => {
    setDay(d)
    setMonth(d.slice(0, 7))
  }
  const goMonth = (delta: number) => {
    const m = shiftMonth(month, delta)
    setMonth(m)
    const days = monthDays(m)
    setDay(days.find((d) => itemsOnDay(d).length) ?? days[0])
  }

  const firstName = profile.name.trim().split(/\s+/)[0]
  const avatar = profile.gender === 'female' ? '/img/avatar-female.jpg' : '/img/avatar-male.jpg'
  const countdown = daysLeft > 0 ? t(lang, 'countdown', { d: daysLeft }) : daysLeft === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')

  return (
    <div className="events" hidden={!active} aria-hidden={!active}>
      <div className="events__wrap">
        <aside className="events__aside">
          <header className="ehead">
            <button type="button" className="ehead__who" onClick={onEditProfile} aria-label={t(lang, 'editProfile')}>
              <img className="ehead__avatar" src={avatar} alt="" width={36} height={36} />
              <span className="ehead__txt">
                <strong>{firstName ? t(lang, 'hi', { name: firstName }) : t(lang, 'hiNoName')}</strong>
                <span>{t(lang, 'journeySub')}</span>
              </span>
            </button>
            <button type="button" className="ehead__btn" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })} aria-label={t(lang, 'language')} lang={lang === 'ar' ? 'en' : 'ar'}>
              <span className="ehead__lang">{lang === 'ar' ? 'EN' : 'ع'}</span>
            </button>
            <button
              type="button"
              className="ehead__btn"
              aria-label={attention.length ? t(lang, 'notifications', { n: attention.length }) : t(lang, 'notificationsNone')}
              onClick={() => attention[0] && setOpenId(attention[0].id)}
            >
              <Icon name="bell" />
              {attention.length > 0 && <span className="ehead__dot" aria-hidden="true" />}
            </button>
            <button type="button" className="ehead__btn" onClick={() => useStore.getState().setMenuOpen(true)} aria-label={t(lang, 'menu')}>
              <Icon name="menu" />
            </button>
          </header>

          <div className="ebig">
            <p className="ebig__eyebrow">{day === todayKey ? `${t(lang, 'today')} · ${fmtWeekday(day, lang)}` : fmtWeekday(day, lang)}</p>
            <h1 className="ebig__date" aria-live="polite">
              {fmtLongDate(day, lang)}
            </h1>
            <p className="ebig__meta">
              {countdown} · {t(lang, 'progressShort', { n: doneCount, total: STATIONS.length })}
            </p>
          </div>

          <DateStrip month={month} day={day} todayKey={todayKey} lang={lang} onPick={pickDay} onMonth={goMonth} canPrev={month > FIRST_MONTH} canNext={month < LAST_MONTH} />

          <div className="efilters" role="radiogroup" aria-label={t(lang, 'filterBy')}>
            {(['all', 'task', 'event'] as const).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} className={`efilter${filter === f ? ' is-on' : ''}`} onClick={() => setFilter(f)}>
                {t(lang, f === 'all' ? 'fAll' : f === 'task' ? 'fTask' : 'fEvent')}
              </button>
            ))}
          </div>
        </aside>

        <main className="events__main">
          <Section id="sec-day" title={day === todayKey ? t(lang, 'today') : t(lang, 'onThisDay')} sub={fmtShortDay(noon(day), lang)}>
            {onDay.length ? (
              <Rows items={onDay} day={day} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />
            ) : (
              <div className="eempty">
                <p>{t(lang, 'nothingThisDay')}</p>
                {nextDay && (
                  <button type="button" className="elink" onClick={() => pickDay(nextDay)}>
                    {t(lang, 'goNext', { date: fmtShortDay(noon(nextDay), lang) })} <Icon name="arrowNext" size={14} />
                  </button>
                )}
              </div>
            )}
          </Section>

          {upcoming.length > 0 && (
            <Section id="sec-up" title={t(lang, 'secUpcoming')} sub={String(upcoming.length)}>
              <Rows items={upcoming} day={null} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />
            </Section>
          )}

          <Section id="sec-done" title={t(lang, 'secCompleted')} sub={String(doneList.length)}>
            {doneList.length ? (
              <Rows items={doneList} day={null} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />
            ) : (
              <p className="eempty__line">{t(lang, 'nothingCompleted')}</p>
            )}
          </Section>
          <p className="efine">{t(lang, 'dataNote')}</p>
        </main>
      </div>
      <EventSheet id={active ? openId : null} onClose={() => setOpenId(null)} />
    </div>
  )
}

function Section({ id, title, sub, children }: { id: string; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="esec" aria-labelledby={id}>
      <h2 id={id} className="esec__title">
        {title}
        <span className="esec__sub">{sub}</span>
      </h2>
      {children}
    </section>
  )
}

function Rows(p: { items: CalItem[]; day: string | null; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void }) {
  return (
    <ul className="erows">
      {p.items.map((i) => (
        <EventCard key={i.id} item={i} status={eventStatus(i, p.now, p.completed)} lang={p.lang} profile={p.profile} day={p.day} onOpen={p.onOpen} />
      ))}
    </ul>
  )
}

interface StripProps {
  month: string
  day: string
  todayKey: string
  lang: Lang
  onPick: (d: string) => void
  onMonth: (delta: number) => void
  canPrev: boolean
  canNext: boolean
}

/** Month switcher + horizontally scrolling day selector. A dot marks days with something on. */
function DateStrip({ month, day, todayKey, lang, onPick, onMonth, canPrev, canNext }: StripProps) {
  const scroller = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const days = monthDays(month)

  // keep the selected day centred: scroll only the strip; physical deltas work in RTL too
  useLayoutEffect(() => {
    const sc = scroller.current
    const el = sc?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!sc || !el) return
    const a = el.getBoundingClientRect()
    const b = sc.getBoundingClientRect()
    sc.scrollBy({ left: a.left + a.width / 2 - (b.left + b.width / 2), behavior: first.current ? 'auto' : 'smooth' })
    first.current = false
  }, [day, month])

  const onKey = (e: KeyboardEvent) => {
    const i = days.indexOf(day)
    const rtl = lang === 'ar'
    let d: string | undefined
    if (e.key === 'ArrowRight') d = days[i + (rtl ? -1 : 1)]
    if (e.key === 'ArrowLeft') d = days[i + (rtl ? 1 : -1)]
    if (d) {
      e.preventDefault()
      onPick(d)
      requestAnimationFrame(() => scroller.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
    }
  }

  return (
    <div className="estrip">
      <div className="estrip__head">
        <span className="estrip__month" aria-live="polite">
          {fmtMonth(month, lang)}
        </span>
        <button type="button" className="ehead__btn" onClick={() => onMonth(-1)} disabled={!canPrev} aria-label={t(lang, 'prevMonth')}>
          <Icon name="arrowPrev" size={18} />
        </button>
        <button type="button" className="ehead__btn" onClick={() => onMonth(1)} disabled={!canNext} aria-label={t(lang, 'nextMonth')}>
          <Icon name="arrowNext" size={18} />
        </button>
      </div>
      <div className="estrip__days" ref={scroller} role="radiogroup" aria-label={t(lang, 'pickDay')} onKeyDown={onKey}>
        {days.map((d) => {
          const has = itemsOnDay(d).length > 0
          const on = d === day
          const label = [fmtLongDate(d, lang), d === todayKey ? t(lang, 'today') : ''].filter(Boolean).join('، ')
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              aria-label={label}
              className={`eday${on ? ' is-on' : ''}${d === todayKey ? ' is-today' : ''}${has ? ' has-items' : ''}`}
              onClick={() => onPick(d)}
            >
              <span className="eday__wd">{fmtWeekdayNarrow(d, lang)}</span>
              <span className="eday__n">{dayNum(d)}</span>
              <span className="eday__dot" aria-hidden="true" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
