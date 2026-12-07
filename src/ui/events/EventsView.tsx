import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../../state/store'
import { t, fmtDate } from '../../i18n/strings'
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
import { CEREMONY_AT, STATIONS, nowMs, resolveDestination } from '../../logic/stations'
import { viewStation } from '../../logic/localize'
import { viewOnMap } from '../../logic/actions'
import type { Lang } from '../../data/types'
import type { Profile } from '../../state/store'
import { Icon } from '../Icon'
import { EventCard, placeLabel } from './EventCard'
import { EventSheet } from './EventSheet'
import { StageIcon } from './StageIcon'
import { STATUS_KEY, dayNum, fmtLongDate, fmtMonthShort, fmtShortDay, fmtWeekday, fmtWeekdayNarrow, hijriDay, hijriRange, weekRange } from './format'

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

  // the demo date tool moves "today": follow it
  useEffect(() => setDay(startDay), [startDay])

  const onDay = itemsOnDay(day)
  const attention = CAL_ITEMS.filter((i) => eventStatus(i, now, completed) === 'urgent')
  const doneCount = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const daysLeft = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const nextDay = CAL_ITEMS.map((i) => i.days.find((d) => d > day)).filter(Boolean).sort()[0]
  const next = nextTask(now, completed)

  const pickDay = (d: string) => {
    setDay(d)
    // on a phone the day's list sits under the grid: bring it into view
    if (window.matchMedia('(max-width: 959px)').matches) {
      requestAnimationFrame(() => document.getElementById('eday-panel')?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'smooth' }))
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

        <NextTask item={next} now={now} completed={completed} lang={lang} profile={profile} onOpen={setOpenId} />

        <div className="events__body">
          <section className="kcal" aria-labelledby="kcal-title">
            <div className="kcal__top">
              <h2 id="kcal-title" className="kcal__title">
                {t(lang, 'calTitle')}
              </h2>
              <p className="kcal__sub">{t(lang, 'calSub')}</p>
            </div>
            <CalendarGrid day={day} todayKey={todayKey} now={now} completed={completed} lang={lang} gender={profile.gender} onPick={pickDay} />
            <Legend lang={lang} />
          </section>

          <aside className="events__day" id="eday-panel">
            <Section id="sec-day" title={day === todayKey ? t(lang, 'today') : t(lang, 'onThisDay')} sub={fmtShortDay(noon(day), lang)}>
              {onDay.length ? (
                <ul className="erows">
                  {onDay.map((i) => (
                    <EventCard key={i.id} item={i} status={eventStatus(i, now, completed)} lang={lang} profile={profile} day={day} onOpen={setOpenId} />
                  ))}
                </ul>
              ) : (
                <div className="eempty">
                  <p>{t(lang, 'nothingThisDay')}</p>
                  {nextDay && (
                    <button type="button" className="elink" onClick={() => setDay(nextDay)}>
                      {t(lang, 'goNext', { date: fmtShortDay(noon(nextDay), lang) })} <Icon name="arrowNext" size={14} />
                    </button>
                  )}
                </div>
              )}
            </Section>
            <p className="efine">{t(lang, 'dataNote')}</p>
          </aside>
        </div>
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

/** The single next step, on top of the page. Only dates the data states. */
function NextTask(p: { item: CalItem | null; now: number; completed: string[]; lang: Lang; profile: Profile; onOpen: (id: string) => void }) {
  const { item, now, lang, profile } = p
  if (!item) {
    return (
      <section className="enext enext--done">
        <p className="enext__eyebrow">{t(lang, 'stCompleted')}</p>
        <h1 className="enext__title">{t(lang, 'allDoneTitle')}</h1>
        <p className="enext__meta">{t(lang, 'allDoneSub')}</p>
        <StageIcon id="after" className="enext__wm" size={132} />
      </section>
    )
  }
  const v = viewStation(item.station, lang, profile.gender)
  const status = eventStatus(item, now, p.completed)
  const km = item.keyMoment
  const when =
    km && km.start > now
      ? fmtDate(km.start, lang)
      : status === 'upcoming'
        ? t(lang, 'opensOn', { date: fmtDate(item.start, lang) })
        : t(lang, 'closesOn', { date: fmtDate(item.end, lang) })
  const physical = !item.online && !!resolveDestination(item.id, profile)
  const link = item.online ? v.links[0] : undefined

  return (
    <section className={`enext enext--${status}`} aria-labelledby="enext-title">
      <p className="enext__eyebrow">
        {t(lang, item.kind === 'task' ? 'nextTaskLbl' : 'nextEventLbl')} · <span className="enext__status">{t(lang, STATUS_KEY[status])}</span>
      </p>
      <h1 id="enext-title" className="enext__title">
        {v.title}
      </h1>
      <p className="enext__q">{v.question}</p>
      <p className="enext__meta">
        {when} · {placeLabel(item, lang, profile)}
      </p>
      <div className="enext__acts">
        <button type="button" className="enext__btn enext__btn--primary" onClick={() => p.onOpen(item.id)} aria-haspopup="dialog">
          {t(lang, 'details')}
        </button>
        {physical && (
          <button type="button" className="enext__btn" onClick={() => viewOnMap(item.id)}>
            <Icon name="map" size={18} /> {t(lang, 'viewOnMap')}
          </button>
        )}
        {link && (
          <a className="enext__btn" href={link.url} target="_blank" rel="noreferrer">
            <Icon name="link" size={18} /> {link.label}
          </a>
        )}
      </div>
      <StageIcon id={item.id} className="enext__wm" size={132} />
    </section>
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
