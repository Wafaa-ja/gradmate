import { describe, expect, it } from 'vitest'
import { guestGate, inviteMessage, INVITE_SLOTS, invitationsAvailable, normalizePhone, formatPhone, sanitizeGuests } from './invites'
import { riyadhTime } from './stations'
import { sanitize } from '../state/store'

describe('invitations', () => {
  it('normalises Saudi and international mobile numbers', () => {
    expect(normalizePhone('0551234567')).toBe('966551234567')
    expect(normalizePhone('551234567')).toBe('966551234567')
    expect(normalizePhone('+966 55 123 4567')).toBe('966551234567')
    expect(normalizePhone('00966551234567')).toBe('966551234567')
    expect(normalizePhone('٠٥٥١٢٣٤٥٦٧')).toBe('966551234567') // Arabic-Indic digits
    expect(normalizePhone('+44 7700 900123')).toBe('447700900123')
    expect(normalizePhone('0112345678')).toBeNull() // landline
    expect(normalizePhone('+966 11 234 5678')).toBeNull()
    expect(normalizePhone('12345')).toBeNull()
    expect(formatPhone('966551234567')).toBe('+966 55 123 4567')
  })

  it('gives two invitations and drops a saved third one', () => {
    expect(INVITE_SLOTS).toBe(2)
    expect(sanitizeGuests([{ slot: 2, name: 'B', phone: '966551234567' }])).toEqual([])
  })

  it('opens the envelopes on invitations day', () => {
    expect(invitationsAvailable(riyadhTime('2027-03-31T12:00'), [])).toBe(false)
    expect(invitationsAvailable(riyadhTime('2027-04-01T08:00'), [])).toBe(true)
    expect(invitationsAvailable(riyadhTime('2027-03-01T08:00'), ['invitations'])).toBe(true)
  })

  it('routes each guest type to its gate from the data', () => {
    expect(guestGate('family', 'ar')).toContain('(1)')
    expect(guestGate('individual', 'ar')).toContain('(2)')
    expect(guestGate('accessible', 'ar')).toContain('(4)')
    expect(guestGate('family', 'en')).toBe('West Gate (1)')
  })

  it('builds a message with the guest, gate, note and the under-8 rule', () => {
    const m = inviteMessage({ name: 'Noura', note: 'Thank you for everything', category: 'individual' }, 'Wafaa', 'en')
    expect(m).toContain('Dear Noura')
    expect(m).toContain('North Gate (2)')
    expect(m).toContain('Thank you for everything')
    expect(m).toContain('under 8')
    expect(m).toContain('Wafaa')
  })

  it('drops invalid or duplicate guests from a save', () => {
    const g = sanitizeGuests([
      { slot: 0, name: 'A', phone: '966551234567', relation: 'mother', category: 'family', note: 'x', sentAt: '2027-04-02T10:00:00Z' },
      { slot: 0, name: 'dup', phone: '966551234567' },
      { slot: 1, name: '', phone: '966551234567' },
      { slot: 2, name: 'B', phone: 'not a number' },
      { slot: 7, name: 'C', phone: '966551234567' },
      { slot: 1, name: 'D', phone: '966561234567', relation: 'cousin', category: 'vip', sentAt: 'nope' },
    ])
    expect(g.map((x) => x.name)).toEqual(['A', 'D'])
    expect(g[1].relation).toBe('other')
    expect(g[1].category).toBe('family')
    expect(g[1].sentAt).toBeNull()
    expect(sanitize({ guests: 'garbage' }).guests).toEqual([])
  })
})
