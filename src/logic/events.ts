import { STATION_DESTINATION } from '../data/campus'
import type { Station } from '../data/types'
import { DATA, STATIONS, riyadhTime } from './stations'

/**
 * Calendar view of the graduation journey.
 * The stations in src/data/stations.json are the only source of truth: every calendar item IS a
 * station (same id), and its dates are the station's own opens_at / closes_at window. Nothing is
 * invented. The only extra times shown are the ones the data file states in `meta`
 * (rehearsal session, ceremony start).
 */

export type EventKind = 'task' | 'event'
export type EventStatus = 'completed' | 'urgent' | 'open' | 'upcoming' | 'missed'
export type CalFilter = 'all' | 'task' | 'event'

/**
 * Tasks: things the graduate has to get done (confirm, collect, plan).
 * Events: scheduled, university-organised moments (rehearsal, gate, seating, ceremony).
 */
const KIND: Record<string, EventKind> = {
  'graduation-status': 'task',
  'gown-schedule': 'task',
  'gown-pickup': 'task',
  invitations: 'task',
  rehearsal: 'event',
  parking: 'task',
  buses: 'task',
  gate: 'event',
  seating: 'event',
  certificate: 'event',
  after: 'task',
}

/** A station is "soon" (urgent) when it is open and closes, or its deadline falls, within 48 h. */
export const URGENT_WINDOW_MS = 48 * 3_600_000

export interface CalItem {
  id: string
  station: Station
  kind: EventKind
  start: number
  end: number
  /** a time the data names explicitly inside the window (e.g. rehearsal session, ceremony start) */
  keyMoment: { start: number; end: number | null } | null
  /** Riyadh-local YYYY-MM-DD days the station is open */
  days: string[]
  /** no physical place for anyone: links/instructions instead of "View on Map" */
  online: boolean
}

/** Riyadh is UTC+3 all year (no DST). */
const OFFSET_MS = 3 * 3_600_000
export function riyadhDay(ms: number): string {
  return new Date(ms + OFFSET_MS).toISOString().slice(0, 10)
}
/** Midnight (Riyadh) of a YYYY-MM-DD day, as epoch ms. */
export function dayStart(day: string): number {
  return riyadhTime(`${day}T00:00`)
}
export function addDays(day: string, n: number): string {
  return riyadhDay(dayStart(day) + n * 86_400_000 + 3_600_000)
}

function daysBetween(a: number, b: number): string[] {
  const out: string[] = []
  let d = riyadhDay(a)
  const last = riyadhDay(b)
  while (d <= last && out.length < 400) {
    out.push(d)
    d = addDays(d, 1)
  }
  return out
}

function keyMomentOf(id: string): CalItem['keyMoment'] {
  const m = DATA.meta
  if (id === 'rehearsal') return { start: riyadhTime(`${m.rehearsal.date}T${m.rehearsal.start}`), end: riyadhTime(`${m.rehearsal.date}T${m.rehearsal.end}`) }
  if (id === 'certificate') return { start: riyadhTime(`${m.ceremony.date}T${m.ceremony.start}`), end: null }
  return null
}

export const CAL_ITEMS: CalItem[] = STATIONS.map((s) => {
  const start = riyadhTime(s.opens_at)
  const end = riyadhTime(s.closes_at)
  const dest = STATION_DESTINATION[s.id]
  return {
    id: s.id,
    station: s,
    kind: KIND[s.id] ?? 'task',
    start,
    end,
    keyMoment: keyMomentOf(s.id),
    days: daysBetween(start, end),
    online: !dest || (dest.male === null && dest.female === null),
  }
})

export const CAL_FIRST_DAY = CAL_ITEMS.reduce((a, i) => (i.days[0] < a ? i.days[0] : a), CAL_ITEMS[0].days[0])
export const CAL_LAST_DAY = CAL_ITEMS.reduce((a, i) => {
  const l = i.days[i.days.length - 1]
  return l > a ? l : a
}, CAL_ITEMS[0].days[0])

export function eventStatus(item: CalItem, now: number, completed: string[]): EventStatus {
  if (completed.includes(item.id)) return 'completed'
  if (now < item.start) return 'upcoming'
  if (now > item.end) return 'missed'
  const dl = item.station.next_deadline ? riyadhTime(item.station.next_deadline.at) : item.end
  const soonest = Math.min(item.end, dl >= now ? dl : item.end)
  return soonest - now <= URGENT_WINDOW_MS ? 'urgent' : 'open'
}

export function matchesFilter(item: CalItem, f: CalFilter): boolean {
  return f === 'all' || item.kind === f
}

export function itemsOnDay(day: string, f: CalFilter = 'all'): CalItem[] {
  return CAL_ITEMS.filter((i) => i.days.includes(day) && matchesFilter(i, f))
}

/** Which kinds fall on a day (for the dots under the date selector). */
export function kindsOnDay(day: string): { task: boolean; event: boolean } {
  const items = itemsOnDay(day)
  return { task: items.some((i) => i.kind === 'task'), event: items.some((i) => i.kind === 'event') }
}

/**
 * The day the calendar opens on: today if anything is scheduled then; otherwise the nearest
 * scheduled day (the first day before the journey starts, the last one after it ends).
 */
export function defaultDay(now: number): string {
  const today = riyadhDay(now)
  if (itemsOnDay(today).length) return today
  if (today < CAL_FIRST_DAY) return CAL_FIRST_DAY
  if (today > CAL_LAST_DAY) return CAL_LAST_DAY
  // a gap between windows: the next day with something on it
  let d = today
  for (let n = 0; n < 60 && !itemsOnDay(d).length; n++) d = addDays(d, 1)
  return itemsOnDay(d).length ? d : today
}

/** Not done yet and opening after the selected day: the "Upcoming" section. */
export function upcomingAfter(day: string, completed: string[], f: CalFilter): CalItem[] {
  return CAL_ITEMS.filter((i) => !completed.includes(i.id) && i.days[0] > day && matchesFilter(i, f)).sort((a, b) => a.start - b.start)
}

export function completedItems(completed: string[], f: CalFilter): CalItem[] {
  return CAL_ITEMS.filter((i) => completed.includes(i.id) && matchesFilter(i, f))
}

/** Days of a month (YYYY-MM) as YYYY-MM-DD. */
export function monthDays(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
}
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}
