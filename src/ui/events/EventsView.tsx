import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../../state/store'
import { t } from '../../i18n/strings'
import {
  CAL_FIRST_DAY,
  CAL_ITEMS,
  CAL_LAST_DAY,
  calendarWeeks,
  defaultDay,
  eventStatus,
  itemsOnDay,
  marksOnDay,
  nextTask,
  riyadhDay,
  stageOfDay,
  weekday,
  type CalItem,
  type DayMark,
} from '../../logic/events'
import { CEREMONY_AT, STATIONS, nowMs } from '../../logic/stations'
import { viewStation } from '../../logic/localize'
import type { Lang } from '../../data/types'
import type { Profile } from '../../state/store'
import { Icon } from '../Icon'
import { placeLabel } from './EventCard'
import { closingText } from '../MissionDeadline'
import { EventSheet } from './EventSheet'
import { StageIcon } from './StageIcon'
import { dayNum, fmtMonth, timeOnDay, fmtLongDate, fmtMonthShort, fmtShortDay, fmtWeekday, fmtWeekdayNarrow, hijriDay, hijriRange, weekRange } from './format'

const noon = (d: string) => Date.parse(`${d}T12:00:00+03:00`)
const CEREMONY_DAY = riyadhDay(CEREMONY_AT)
const WEEKS = calendarWeeks()

/**
 * "My Events": the next task on top, then the whole journey as a KFUPM-style academic calendar
 * (Sunday–Saturday week rows, numbered weeks, Hijri dates, a faint emblem per stage). Every entry
 * is a station from stations.json (same id), so completing it here or on the map is one progress.
 */
export function EventsView({ active }: { active: boolean }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)

  const now = nowMs(dateOverride)
  const todayKey = riyadhDay(now)
  const startDay = useMemo(() => defaultDay(now), [dateOverride]) // eslint-disable-line react-hooks/exhaustive-deps
  // the day tapped in the calendar; `card` says whether its floating card is open
  const [day, setDay] = useState(startDay)
  const [card, setCard] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')

  // the demo date tool moves "today": follow it
  useEffect(() => {
    setDay(startDay)
    setCard(false)
  }, [startDay])

  const attention = CAL_ITEMS.filter((i) => eventStatus(i, now, completed) === 'urgent')
  const doneCount = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const daysLeft = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const next = nextTask(now, completed)

  const pickDay = (d: string) => {
    setDay(d)
    setCard(true)
  }

  const firstName = profile.name.trim().split(/\s+/)[0]
  const avatar = profile.gender === 'female' ? '/img/avatar-female.jpg' : '/img/avatar-male.jpg'
  const countdown = daysLeft > 0 ? t(lang, 'countdown', { d: daysLeft }) : daysLeft === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')

  return (
    <>
    <div className="events" hidden={!active} aria-hidden={!active}>
      <div className="events__wrap">
        <header className="ehead">
          {/* the avatar and name open the menu: no loose icons above a bottom-bar layout */}
          <button type="button" className="ehead__who" onClick={() => useStore.getState().setMenuOpen(true)} aria-haspopup="dialog" title={t(lang, 'menu')}>
            <span className="menu-avatar">
              <img className="ehead__avatar" src={avatar} alt="" width={36} height={36} />
              <span className="menu-badge" aria-hidden="true">
                <Icon name="menu" size={11} />
              </span>
            </span>
            <span className="sr-only">{t(lang, 'menu')}: </span>
            <span className="ehead__txt">
              <span className="ehead__hi">
                {firstName ? (
                  <>
                    {t(lang, 'hiWord')} <b>{firstName}</b>
                  </>
                ) : (
                  t(lang, 'hiNoName')
                )}
              </span>
              <span>
                {countdown} · {t(lang, 'progressDone', { n: doneCount, total: STATIONS.length })}
              </span>
            </span>
          </button>
          {/* the bell shows only when there is something to open */}
          {attention.length > 0 && (
            <button type="button" className="ehead__btn" aria-label={t(lang, 'notifications', { n: attention.length })} onClick={() => setOpenId(attention[0].id)}>
              <Icon name="bell" />
              <span className="ehead__dot" aria-hidden="true" />
            </button>
          )}
        </header>

        <TodayStrip todayKey={todayKey} day={startDay} next={next} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />

        <div className="events__body">
          <section className="kcal" aria-labelledby="kcal-title">
            <div className="kcal__top">
              <h2 id="kcal-title" className="kcal__title">
                {t(lang, 'calTitle')}
              </h2>
              <p className="kcal__sub">{t(lang, 'calSub')}</p>
              <div className="kview" role="radiogroup" aria-label={t(lang, 'viewAs')}>
                <button type="button" role="radio" aria-checked={view === 'grid'} className="kview__btn" onClick={() => setView('grid')} aria-label={t(lang, 'viewGrid')} title={t(lang, 'viewGrid')}>
                  <Icon name="calendar" size={18} />
                </button>
                <button type="button" role="radio" aria-checked={view === 'list'} className="kview__btn" onClick={() => setView('list')} aria-label={t(lang, 'viewList')} title={t(lang, 'viewList')}>
                  <Icon name="list" size={18} />
                </button>
              </div>
            </div>
            {view === 'grid' ? (
              <>
                <CalendarGrid day={day} todayKey={todayKey} now={now} completed={completed} lang={lang} gender={profile.gender} onPick={pickDay} />
                <Legend lang={lang} />
              </>
            ) : (
              <Agenda todayKey={todayKey} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />
            )}
            <p className="efine">{t(lang, 'dataNote')}</p>
          </section>
        </div>
      </div>
    </div>
      {active && card && <DayCard day={day} todayKey={todayKey} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} covered={openId !== null} onClose={() => setCard(false)} />}
      <EventSheet id={active ? openId : null} onClose={() => setOpenId(null)} />
    </>
  )
}

type ChipProps = { item: CalItem; day: string; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void; label?: string }

/** A thin, one-line entry like a Google Calendar event: colour bar, title, time. */
function Chip({ item, day, now, completed, lang, profile, onOpen, label }: ChipProps) {
  const v = viewStation(item.station, lang, profile.gender)
  const status = eventStatus(item, now, completed)
  const cls = `gchip gchip--${item.kind}${status === 'urgent' ? ' gchip--urgent' : ''}${status === 'completed' ? ' is-done' : ''}${status === 'missed' ? ' is-missed' : ''}`
  return (
    <li>
      <button type="button" className={cls} onClick={() => onOpen(item.id)} aria-haspopup="dialog">
        {/* a checklist box: ticked once the mission is done */}
        <span className="gchip__box" aria-hidden="true">
          {status === 'completed' && <Icon name="check" size={14} />}
        </span>
        <span className="gchip__text">
          <span className="gchip__title">{label ?? v.title}</span>
          <span className="gchip__time">
            {timeOnDay(item, day, lang)}
            {!item.online && ` · ${placeLabel(item, lang, profile)}`}
          </span>
        </span>
        {status === 'urgent' && <span className="gchip__flag">{closingText(item.station, now, lang) ?? t(lang, 'stUrgent')}</span>}
        {status === 'completed' && <span className="sr-only">{t(lang, 'stateDone')}</span>}
        <span className="gchip__go">
          <span aria-hidden="true">{t(lang, 'details')}</span>
          <Icon name="arrowNext" size={16} />
        </span>
      </button>
    </li>
  )
}

type DayProps = { day: string; todayKey: string; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void }

const dayItems = (day: string, completed: string[]) =>
  itemsOnDay(day).sort((a, b) => Number(completed.includes(a.id)) - Number(completed.includes(b.id)) || a.end - b.end)

/** A day's missions as a checklist: how many are ticked, and a row to open each one. */
function Checklist({ items, day, now, completed, lang, profile, onOpen }: Omit<DayProps, 'todayKey'> & { items: CalItem[] }) {
  return (
    <>
      <p className="gcheck__head">
        <b>{t(lang, 'checklist', { n: items.filter((i) => completed.includes(i.id)).length, total: items.length })}</b>
        <span>{t(lang, 'checklistHint')}</span>
      </p>
      <ul className="gchips">
        {items.map((i) => (
          <Chip key={i.id} item={i} day={day} now={now} completed={completed} lang={lang} profile={profile} onOpen={onOpen} />
        ))}
      </ul>
    </>
  )
}

/** Floating card for the day tapped in the calendar, so the tap visibly does something. */
function DayCard(p: DayProps & { covered: boolean; onClose: () => void }) {
  const { day, lang, covered, onClose } = p
  const items = dayItems(day, p.completed)
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => head.current?.focus({ preventScroll: true }), [day])
  useEffect(() => {
    // a mission's details open on top of this card and take Escape first
    if (covered) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [covered, onClose])
  return (
    <div className="esheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="esheet" role="dialog" aria-modal="true" aria-labelledby="daycard-title">
        <div className="esheet__grab" aria-hidden="true" />
        <header className="esheet__head">
          <p className="esheet__eyebrow">{day === p.todayKey ? t(lang, 'today') : t(lang, 'selectedDay')}</p>
          <button type="button" className="ehead__btn" onClick={onClose} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        </header>
        <div className="esheet__body">
          <h2 id="daycard-title" ref={head} tabIndex={-1} className="esheet__title">
            {fmtWeekday(day, lang)} <small>{fmtShortDay(noon(day), lang)}</small>
          </h2>
          {items.length ? <Checklist {...p} items={items} /> : <p className="gtoday__none">{t(lang, 'nothingThisDay')}</p>}
        </div>
      </section>
    </div>
  )
}

/** Top of the page: only today's missions, as a checklist. */
function TodayStrip(p: DayProps & { next: CalItem | null }) {
  const { day, todayKey, lang } = p
  const isToday = day === todayKey
  const items = dayItems(day, p.completed)
  return (
    <section className="gtoday" aria-labelledby="gtoday-title">
      <h2 id="gtoday-title" className="gtoday__head">
        {isToday ? t(lang, 'today') : fmtWeekday(day, lang)} <span>{fmtShortDay(noon(day), lang)}</span>
      </h2>
      {items.length ? (
        <Checklist {...p} items={items} />
      ) : (
        <p className="gtoday__none">
          {isToday ? t(lang, 'nothingToday') : t(lang, 'nothingThisDay')}
          {isToday && p.next && (
            <>
              {' · '}
              <button type="button" className="elink" onClick={() => p.onOpen(p.next!.id)}>
                {t(lang, 'nextUp', { title: viewStation(p.next.station, lang, p.profile.gender).title, date: fmtShortDay(p.next.start, lang) })}
              </button>
            </>
          )}
        </p>
      )}
    </section>
  )
}

/** Phone-friendly list (Google Calendar "Schedule"): every day something opens, closes or happens. */
function Agenda(p: { todayKey: string; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void }) {
  const { lang } = p
  const days = WEEKS.flat().filter((d) => marksOnDay(d).length > 0)
  let lastMonth = ''
  return (
    <ol className="agenda">
      {days.map((d) => {
        const month = d.slice(0, 7)
        const showMonth = month !== lastMonth
        lastMonth = month
        return (
          <li key={d} className={`agenda__day${d === p.todayKey ? ' is-today' : ''}${d < p.todayKey ? ' is-past' : ''}`}>
            {showMonth && <h3 className="agenda__month">{fmtMonth(month, lang)}</h3>}
            <div className="agenda__row">
              <div className="agenda__date" aria-label={fmtLongDate(d, lang)}>
                <span className="agenda__wd">{fmtWeekday(d, lang)}</span>
                <span className="agenda__n">{dayNum(d)}</span>
              </div>
              <ul className="gchips">
                {marksOnDay(d).map((m) => (
                  <Chip
                    key={m.item.id}
                    item={m.item}
                    day={d}
                    now={p.now}
                    completed={p.completed}
                    lang={lang}
                    profile={p.profile}
                    onOpen={p.onOpen}
                    label={markText(m, viewStation(m.item.station, lang, p.profile.gender).title, lang)}
                  />
                ))}
              </ul>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

interface GridProps {
  day: string
  todayKey: string
  now: number
  completed: string[]
  lang: Lang
  gender: Profile['gender']
  onPick: (d: string) => void
}

function markText(m: DayMark, title: string, lang: Lang): string {
  if (m.type === 'opens') return t(lang, 'markOpens', { title })
  if (m.type === 'closes') return t(lang, 'markCloses', { title })
  return title
}

/** chips shown in one day square before the rest fold into "+n" */
const DAY_CHIPS = 3

/** Sunday–Saturday week rows like the KFUPM academic calendar. */
function CalendarGrid({ day, todayKey, now, completed, lang, gender, onPick }: GridProps) {
  const head = WEEKS[0]
  return (
    <table className="kcal__grid">
      <thead>
        <tr>
          <th scope="col" className="kcal__wkh">
            {t(lang, 'weeksCol')}
          </th>
          {head.map((d) => (
            <th key={d} scope="col" className={`kcal__dh${weekday(d) >= 5 ? ' is-weekend' : ''}`}>
              <span className="kcal__dh-long">{fmtWeekday(d, lang)}</span>
              <abbr className="kcal__dh-short" title={fmtWeekday(d, lang)}>
                {fmtWeekdayNarrow(d, lang)}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {WEEKS.map((w, wi) => (
          <tr key={w[0]}>
            <th scope="row" className="kcal__wk" aria-label={`${t(lang, 'weekN', { n: wi + 1 })}، ${weekRange(w[0], w[6], lang)}`}>
              <span className="kcal__wk-range">{weekRange(w[0], w[6], lang)}</span>
              <span className="kcal__wk-n">{String(wi + 1).padStart(2, '0')}</span>
              <span className="kcal__wk-hijri">{hijriRange(w[0], w[6], lang)}</span>
            </th>
            {w.map((d, di) => (
              <td key={d} className="kcal__td">
                <DayCell d={d} first={wi === 0 && di === 0} selected={d === day} today={d === todayKey} now={now} completed={completed} lang={lang} gender={gender} onPick={onPick} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DayCell(p: { d: string; first: boolean; selected: boolean; today: boolean; now: number; completed: string[]; lang: Lang; gender: Profile['gender']; onPick: (d: string) => void }) {
  const { d, lang } = p
  const inRange = d >= CAL_FIRST_DAY && d <= CAL_LAST_DAY
  const weekend = weekday(d) >= 5
  const marks = marksOnDay(d)
  const stage = inRange ? stageOfDay(d) : null
  const ceremony = d === CEREMONY_DAY
  const lead = marks[0]
  const allDone = stage ? itemsOnDay(d).every((i) => p.completed.includes(i.id)) : false
  const showMonth = p.first || d.endsWith('-01')

  const cls = [
    'kcal__day',
    weekend && 'is-weekend',
    !inRange && 'is-out',
    stage && 'is-open',
    lead && `has-mark has-${lead.item.kind}`,
    ceremony && 'is-ceremony',
    allDone && 'is-done',
    p.selected && 'is-sel',
    p.today && 'is-today',
    showMonth && 'has-month',
  ]
    .filter(Boolean)
    .join(' ')

  const label = [fmtLongDate(d, lang), p.today ? t(lang, 'today') : '', ...marks.map((m) => markText(m, viewStation(m.item.station, lang, p.gender).title, lang))].filter(Boolean).join('، ')

  return (
    <button type="button" className={cls} disabled={!inRange} aria-pressed={p.selected} aria-label={label} onClick={() => p.onPick(d)}>
      <span className="kcal__head">
        <span className="kcal__num">{dayNum(d)}</span>
        {showMonth && <span className="kcal__month">{fmtMonthShort(d, lang)}</span>}
        <span className="kcal__hijri">{hijriDay(d, lang)}</span>
      </span>
      {/* an empty day inside a mission's window carries its faint emblem: still open */}
      {stage && marks.length === 0 && <StageIcon id={stage.id} className="kcal__wm" size={40} />}
      {/* the day's missions as small task chips, like a phone calendar */}
      {marks.slice(0, DAY_CHIPS).map((m) => (
        <span
          key={`${m.item.id}:${m.type}`}
          className={`kchip kchip--${m.type === 'closes' ? 'closes' : m.item.kind}${p.completed.includes(m.item.id) ? ' is-done' : ''}`}
        >
          {viewStation(m.item.station, lang, p.gender).title}
        </span>
      ))}
      {marks.length > DAY_CHIPS && <span className="kcal__more">{t(lang, 'moreMarks', { n: marks.length - DAY_CHIPS })}</span>}
    </button>
  )
}

function Legend({ lang }: { lang: Lang }) {
  const items: [string, Parameters<typeof t>[1]][] = [
    ['task', 'lgTask'],
    ['closes', 'lgCloses'],
    ['event', 'lgEvent'],
    ['ceremony', 'lgCeremony'],
    ['weekend', 'lgWeekend'],
  ]
  return (
    <ul className="kcal__legend">
      {items.map(([k, key]) => (
        <li key={k}>
          <span className={`kcal__sw kcal__sw--${k}`} aria-hidden="true" />
          {t(lang, key)}
        </li>
      ))}
    </ul>
  )
}
