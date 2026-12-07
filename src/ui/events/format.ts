import type { Lang } from '../../data/types'
import { t } from '../../i18n/strings'
import { dayStart, riyadhDay, type CalItem, type EventStatus } from '../../logic/events'

const LOCALE = (lang: Lang) => (lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB')
const fmt = (lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE(lang), { timeZone: 'Asia/Riyadh', ...o })

export const fmtTime = (ms: number, lang: Lang) => fmt(lang, { hour: 'numeric', minute: '2-digit', hour12: true }).format(ms)
export const fmtShortDay = (ms: number, lang: Lang) => fmt(lang, { weekday: 'short', day: 'numeric', month: 'short' }).format(ms)
export const fmtWeekday = (day: string, lang: Lang) => fmt(lang, { weekday: 'long' }).format(dayStart(day) + 43_200_000)
export const fmtWeekdayNarrow = (day: string, lang: Lang) => fmt(lang, { weekday: 'narrow' }).format(dayStart(day) + 43_200_000)
export const fmtLongDate = (day: string, lang: Lang) => fmt(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(dayStart(day) + 43_200_000)
export const fmtMonth = (month: string, lang: Lang) => fmt(lang, { month: 'long', year: 'numeric' }).format(dayStart(`${month}-15`))
export const dayNum = (day: string) => String(Number(day.slice(8, 10)))

/** The time line of a card, for the day being viewed. Only times stated in the data. */
export function timeOnDay(item: CalItem, day: string, lang: Lang): string {
  const km = item.keyMoment
  if (km && riyadhDay(km.start) === day) return km.end ? `${fmtTime(km.start, lang)} – ${fmtTime(km.end, lang)}` : fmtTime(km.start, lang)
  const s = riyadhDay(item.start)
  const e = riyadhDay(item.end)
  if (s === day && e === day) return `${fmtTime(item.start, lang)} – ${fmtTime(item.end, lang)}`
  if (s === day) return t(lang, 'opensAt', { time: fmtTime(item.start, lang) })
  if (e === day) return t(lang, 'closesAt', { time: fmtTime(item.end, lang) })
  return t(lang, 'openUntil', { date: fmtShortDay(item.end, lang) })
}

/** The whole window, for lists without a day context (Upcoming / Completed). */
export function windowText(item: CalItem, lang: Lang): string {
  if (riyadhDay(item.start) === riyadhDay(item.end)) return `${fmtShortDay(item.start, lang)} · ${fmtTime(item.start, lang)} – ${fmtTime(item.end, lang)}`
  return `${fmtShortDay(item.start, lang)} – ${fmtShortDay(item.end, lang)}`
}

export const STATUS_KEY = {
  completed: 'stCompleted',
  urgent: 'stUrgent',
  open: 'stOpen',
  upcoming: 'stUpcoming',
  missed: 'stMissed',
} as const satisfies Record<EventStatus, string>
