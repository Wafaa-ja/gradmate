import { describe, expect, it } from 'vitest'
import { migrate, sanitize } from './store'
import { riyadhTime, todayStation, resolveDestination, STATIONS } from '../logic/stations'

describe('save validation', () => {
  it('returns safe defaults for garbage', () => {
    for (const bad of [null, 42, 'x', [], { profile: { name: 1 } }]) {
      const s = sanitize(bad)
      expect(s.profile).toBeNull()
      expect(s.completed).toEqual([])
      expect(s.settings.lang).toBe('ar')
    }
  })

  it('keeps valid data and drops invalid fields', () => {
    const s = sanitize({
      profile: { name: 'Rahaf', gender: 'female', college: 'CCM', degree: 'bachelor', graduateId: 'G57-0001' },
      completed: ['gate', 'gate', 3],
      settings: { lang: 'en', motion: 'warp', quality: 'low' },
      checkpoint: 'not-a-node',
      dateOverride: 'nonsense',
    })
    expect(s.profile?.college).toBe('CCM')
    expect(s.completed).toEqual([]) // array with a non-string is rejected entirely
    expect(s.settings.lang).toBe('en')
    expect(s.settings.motion).toBe('system')
    expect(s.settings.quality).toBe('low')
    expect(s.checkpoint).toBeNull()
    expect(s.dateOverride).toBeNull()
  })

  it('drops station and locker ids that do not exist (stale or tampered saves)', () => {
    const s = sanitize({ completed: ['gate', 'bogus-id', 'gate'], collected: ['gown', 'spaceship'] })
    expect(s.completed).toEqual(['gate'])
    expect(s.collected).toEqual(['gown'])
  })

  it('migrates v1 saves', () => {
    const s = migrate({ done: ['gate'] }, 1)
    expect(s.completed).toEqual(['gate'])
  })
})

describe('today station (Asia/Riyadh)', () => {
  it('opens on station 1 before anything opens', () => {
    expect(todayStation(Date.parse('2026-12-06T12:00:00+03:00')).id).toBe('graduation-status')
  })
  it('picks the most recently opened station when windows overlap', () => {
    // 5 April: invitations (opened 1 Apr), gown-schedule (28 Mar), gown-pickup (4 Apr) are all open
    expect(todayStation(riyadhTime('2027-04-05T10:00')).id).toBe('gown-pickup')
  })
  it('ceremony evening opens on the ceremony station', () => {
    expect(todayStation(riyadhTime('2027-04-15T20:30')).id).toBe('ceremony')
  })
  it('after everything closes → last station', () => {
    expect(todayStation(riyadhTime('2027-06-01T10:00')).id).toBe('after')
  })
})

describe('destinations', () => {
  it('online steps have no destination; physical ones depend on gender', () => {
    const male = { name: 'x', gender: 'male' as const, college: 'KBS' as const, degree: 'bachelor' as const, graduateId: null, resident: false }
    const female = { ...male, gender: 'female' as const }
    expect(resolveDestination('graduation-status', male)).toBeNull()
    expect(resolveDestination('gown-pickup', male)!.dest.id).toBe('b54')
    expect(resolveDestination('gown-pickup', female)!.dest.id).toBe('b68')
    expect(resolveDestination('seating', male)!.node).toBe('seat:zone_male__business')
    expect(resolveDestination('seating', female)!.node).toBe('seat:zone_female_undergraduate__business')
    expect(resolveDestination('ceremony', male)!.dest.id).toBe('procession') // the ceremony replaced the certificate station
    expect(STATIONS.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  })
})
