import { describe, expect, it } from 'vitest'
import { daysToClose, missionIcs } from './ics'
import { STATIONS, riyadhTime } from './stations'

const long = STATIONS.find((s) => riyadhTime(s.closes_at) - riyadhTime(s.opens_at) > 86_400_000)!

describe('mission deadlines', () => {
  const closes = riyadhTime(long.closes_at)

  it('warns only in the last three days of an open mission', () => {
    expect(daysToClose(long, riyadhTime(long.opens_at) - 1)).toBeNull()
    expect(daysToClose(long, closes - 4 * 86_400_000)).toBeNull()
    expect(daysToClose(long, closes - 36 * 3_600_000)).toBe(2)
    expect(daysToClose(long, closes - 3_600_000)).toBe(1)
    expect(daysToClose(long, closes)).toBeNull()
  })

  it('writes a long mission as a reminder at its deadline', () => {
    const ics = missionIcs(long, 'Title', 'Last day: Title', 'Building 68, room 1; hall', 0)
    expect(ics).toContain('SUMMARY:Last day: Title')
    expect(ics).toContain('LOCATION:Building 68\\, room 1\\; hall')
    expect(ics).toContain(`DTEND:${new Date(closes).toISOString().replace(/[-:]/g, '').replace('.000', '')}`)
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
  })
})
