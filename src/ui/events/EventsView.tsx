import { useEffect, useMemo, useState } from 'react'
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
  const [openId, setOpenId] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')

  // the demo date tool moves "today": follow it
  useEffect(() => setDay(startDay), [startDay])

  const attention = CAL_ITEMS.filter((i) => eventStatus(i, now, completed) === 'urgent')
  const doneCount = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const daysLeft = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const next = nextTask(now, completed)

  const pickDay = (d: string) => {
    setDay(d)
    // on a phone the day's list sits under the grid: bring it into view
    if (window.matchMedia('(max-width: 959px)').matches) {
      requestAnimationFrame(() => document.getElementById('gtoday-title')?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'smooth' }))
    }
  }

  const firstName = profile.name.trim().split(/\s+/)[0]
  const avatar = profile.gender === 'female' ? '/img/avatar-female.jpg' : '/img/avatar-male.jpg'
  const countdown = daysLeft > 0 ? t(lang, 'countdown', { d: daysLeft }) : daysLeft === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')

  return (
    <div className="events" hidden={!active} aria-hidden={!active}>
      <div className="events__wrap">
        <header className="ehead">
          <button type="button" className="ehead__who" onClick={onEditProfile} aria-label={t(lang, 'editProfile')}>
            <img className="ehead__avatar" src={avatar} alt="" width={36} height={36} />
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
                {countdown} · {t(lang, 'progressShort', { n: doneCount, total: STATIONS.length })}
              </span>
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

        <TodayStrip todayKey={todayKey} day={day} onToday={() => setDay(todayKey)} next={next} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />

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
      <EventSheet id={active ? openId : null} onClose={() => setOpenId(null)} />
    </div>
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
        <span className="gchip__title">{label ?? v.title}</span>
        <span className="gchip__time">
          {timeOnDay(item, day, lang)}
          {!item.online && ` · ${placeLabel(item, lang, profile)}`}
        </span>
        {status === 'urgent' && <span className="gchip__flag">{t(lang, 'stUrgent')}</span>}
        {status === 'completed' && <Icon name="check" size={14} />}
      </button>
    </li>
  )
}

/** Top of the page: only today's steps, as thin chips. */
function TodayStrip(p: { todayKey: string; day: string; onToday: () => void; next: CalItem | null; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void }) {
  const { day, todayKey, lang } = p
  const isToday = day === todayKey
  const items = itemsOnDay(day).sort((a, b) => Number(p.completed.includes(a.id)) - Number(p.completed.includes(b.id)) || a.end - b.end)
  return (
    <section className="gtoday" aria-labelledby="gtoday-title">
      <h2 id="gtoday-title" className="gtoday__head">
        {isToday ? t(lang, 'today') : fmtWeekday(day, lang)} <span>{fmtShortDay(noon(day), lang)}</span>
        {!isToday && (
          <button type="button" className="elink gtoday__back" onClick={p.onToday}>
            {t(lang, 'backToToday')}
          </button>
        )}
      </h2>
      {items.length ? (
        <ul className="gchips">
          {items.map((i) => (
            <Chip key={i.id} item={i} day={day} now={p.now} completed={p.completed} lang={lang} profile={p.profile} onOpen={p.onOpen} />
          ))}
        </ul>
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
  const leadTitle = lead ? viewStation(lead.item.station, lang, p.gender).title : ''
  const allDone = stage ? itemsOnDay(d).every((i) => p.completed.includes(i.id)) : false
  const urgent = marks.some((m) => m.type !== 'opens' && eventStatus(m.item, p.now, p.completed) === 'urgent')
  const showMonth = p.first || d.endsWith('-01')

  const cls = [
    'kcal__day',
    weekend && 'is-weekend',
    !inRange && 'is-out',
    stage && 'is-open',
    lead && `has-mark has-${lead.item.kind}`,
    ceremony && 'is-ceremony',
    urgent && 'is-urgent',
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
      <span className="kcal__num">{dayNum(d)}</span>
      {lead && (
        <span className="kcal__lbl">
          {markText(lead, leadTitle, lang)}
          {marks.length > 1 && <span className="kcal__more"> {t(lang, 'moreMarks', { n: marks.length - 1 })}</span>}
        </span>
      )}
      {stage && <StageIcon id={stage.id} className="kcal__wm" size={48} />}
      {showMonth && <span className="kcal__month">{fmtMonthShort(d, lang)}</span>}
      <span className="kcal__hijri">{hijriDay(d, lang)}</span>
    </button>
  )
}

function Legend({ lang }: { lang: Lang }) {
  const items: [string, Parameters<typeof t>[1]][] = [
    ['task', 'lgTask'],
    ['event', 'lgEvent'],
    ['ceremony', 'lgCeremony'],
    ['open', 'lgOpen'],
    ['weekend', 'lgWeekend'],
  ]
  return (
    <ul className="kcal__legend">
      {items.map(([k, key]) => (
        <li key={k}>
          <span className={`kcal__sw kcal__sw--${k}`} aria-hidden="true">
            {k === 'open' && <StageIcon id="gown-pickup" size={14} />}
          </span>
          {t(lang, key)}
        </li>
      ))}
    </ul>
  )
}
