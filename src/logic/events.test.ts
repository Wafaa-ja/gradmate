import { describe, expect, it } from 'vitest'
import { CAL_ITEMS, addDays, defaultDay, eventStatus, itemsOnDay, kindsOnDay, monthDays, riyadhDay, shiftMonth, upcomingAfter } from './events'
import { STATIONS, riyadhTime } from './stations'
import { STATION_DESTINATION } from '../data/campus'

describe('events calendar', () => {
  it('has exactly one calendar item per station, with the same id and dates', () => {
    expect(CAL_ITEMS.map((i) => i.id)).toEqual(STATIONS.map((s) => s.id))
    for (const i of CAL_ITEMS) {
      expect(i.start).toBe(riyadhTime(i.station.opens_at))
      expect(i.end).toBe(riyadhTime(i.station.closes_at))
      expect(i.days[0]).toBe(i.station.opens_at.slice(0, 10))
      expect(i.days[i.days.length - 1]).toBe(i.station.closes_at.slice(0, 10))
    }
  })

  it('marks online-only steps from the campus destination map', () => {
    for (const i of CAL_ITEMS) {
      const d = STATION_DESTINATION[i.id]
      expect(i.online).toBe(d.male === null && d.female === null)
    }
    expect(CAL_ITEMS.find((i) => i.id === 'graduation-status')!.online).toBe(true)
    expect(CAL_ITEMS.find((i) => i.id === 'gown-pickup')!.online).toBe(false)
  })

  it('takes key moments only from the data meta (rehearsal, ceremony)', () => {
    const r = CAL_ITEMS.find((i) => i.id === 'rehearsal')!
    expect(r.keyMoment).toEqual({ start: riyadhTime('2027-04-14T20:30'), end: riyadhTime('2027-04-14T22:30') })
    expect(CAL_ITEMS.find((i) => i.id === 'certificate')!.keyMoment!.start).toBe(riyadhTime('2027-04-15T20:00'))
    expect(CAL_ITEMS.filter((i) => i.keyMoment).length).toBe(2)
  })

  it('computes Riyadh days, including late-evening times', () => {
    expect(riyadhDay(riyadhTime('2027-04-01T23:59'))).toBe('2027-04-01')
    expect(addDays('2027-03-31', 1)).toBe('2027-04-01')
    expect(monthDays('2027-04').length).toBe(30)
    expect(shiftMonth('2027-03', 1)).toBe('2027-04')
  })

  it('places stations on every day of their window', () => {
    expect(itemsOnDay('2027-04-15').map((i) => i.id)).toContain('certificate')
    expect(itemsOnDay('2027-04-06').map((i) => i.id)).toEqual(expect.arrayContaining(['gown-schedule', 'gown-pickup', 'invitations']))
    expect(itemsOnDay('2027-04-15', 'event').every((i) => i.kind === 'event')).toBe(true)
    expect(kindsOnDay('2027-03-01')).toEqual({ task: false, event: false })
  })

  it('opens on the nearest scheduled day', () => {
    expect(defaultDay(riyadhTime('2026-12-07T10:00'))).toBe('2027-03-21')
    expect(defaultDay(riyadhTime('2027-04-15T09:00'))).toBe('2027-04-15')
    expect(defaultDay(riyadhTime('2027-06-01T09:00'))).toBe('2027-04-30')
  })

  it('derives status from time and saved progress', () => {
    const pickup = CAL_ITEMS.find((i) => i.id === 'gown-pickup')!
    expect(eventStatus(pickup, riyadhTime('2027-04-01T10:00'), [])).toBe('upcoming')
    expect(eventStatus(pickup, riyadhTime('2027-04-04T10:00'), [])).toBe('open')
    expect(eventStatus(pickup, riyadhTime('2027-04-07T10:00'), [])).toBe('urgent')
    expect(eventStatus(pickup, riyadhTime('2027-04-09T10:00'), [])).toBe('missed')
    expect(eventStatus(pickup, riyadhTime('2027-04-09T10:00'), ['gown-pickup'])).toBe('completed')
  })

  it('lists upcoming items after a day, skipping completed ones', () => {
    const up = upcomingAfter('2027-04-10', ['parking'], 'all').map((i) => i.id)
    expect(up).toContain('rehearsal')
    expect(up).not.toContain('parking')
    expect(up).not.toContain('gown-pickup')
  })
})
