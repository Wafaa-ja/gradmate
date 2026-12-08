import type { Station } from '../data/types'
import { riyadhTime } from './stations'

const DAY = 86_400_000

/** Whole days left when an open mission closes within three days, otherwise null. */
export function daysToClose(s: Station, now: number): number | null {
  const left = riyadhTime(s.closes_at) - now
  if (now < riyadhTime(s.opens_at) || left <= 0 || left > 3 * DAY) return null
  return Math.ceil(left / DAY)
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/**
 * A calendar file for one mission. A window longer than a day becomes a reminder in its last hour
 * (a two-week block would swamp a phone calendar); a short one keeps its own times.
 */
export function missionIcs(s: Station, title: string, deadlineTitle: string, location: string, now: number): string {
  const opens = riyadhTime(s.opens_at)
  const closes = riyadhTime(s.closes_at)
  const long = closes - opens > DAY
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GradMate//AR',
    'BEGIN:VEVENT',
    `UID:${s.id}@gradmate`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(long ? closes - 3_600_000 : opens)}`,
    `DTEND:${stamp(closes)}`,
    `SUMMARY:${esc(long ? deadlineTitle : title)}`,
    ...(location ? [`LOCATION:${esc(location)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
