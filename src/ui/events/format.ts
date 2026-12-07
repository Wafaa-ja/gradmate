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

const noonOf = (day: string) => dayStart(day) + 43_200_000
const HIJRI = (lang: Lang, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-u-ca-islamic-umalqura', { timeZone: 'Asia/Riyadh', ...o })

/** Hijri (Umm al-Qura) day of month, as printed small in each cell of the KFUPM calendar. */
export const hijriDay = (day: string, lang: Lang) => HIJRI(lang, { day: 'numeric' }).format(noonOf(day))

/** "Ramadan 13 – 19" or "Ramadan 27 – Shawwal 3" for a week row. */
export function hijriRange(a: string, b: string, lang: Lang): string {
  const month = HIJRI(lang, { month: 'long' })
  const ma = month.format(noonOf(a))
  const mb = month.format(noonOf(b))
  const da = hijriDay(a, lang)
  const db = hijriDay(b, lang)
  if (lang === 'ar') return ma === mb ? `${da} – ${db} ${ma}` : `${da} ${ma} – ${db} ${mb}`
  return ma === mb ? `${ma} ${da} – ${db}` : `${ma} ${da} – ${mb} ${db}`
}

/** "Mar 21 – 27" / "Mar 28 – Apr 3" for a week row. */
export function weekRange(a: string, b: string, lang: Lang): string {
  const m = fmt(lang, { month: 'short' })
  const ma = m.format(noonOf(a))
  const mb = m.format(noonOf(b))
  const da = dayNum(a)
  const db = dayNum(b)
  if (lang === 'ar') return ma === mb ? `${da} – ${db} ${ma}` : `${da} ${ma} – ${db} ${mb}`
  return ma === mb ? `${ma} ${da} – ${db}` : `${ma} ${da} – ${mb} ${db}`
}

export const fmtMonthShort = (day: string, lang: Lang) => fmt(lang, { month: 'short' }).format(noonOf(day))
