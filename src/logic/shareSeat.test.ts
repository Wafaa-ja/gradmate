import { describe, expect, it } from 'vitest'
import { readSeatHash, seatLink } from './shareSeat'

const seat = { name: 'رهف الخالدي', zone: 'Female undergraduate | Computing & Mathematics', row: 3, number: 12, guests: ['family' as const] }

describe('seat link', () => {
  it('comes back as sent, with the first name only', () => {
    const url = new URL(seatLink('https://x.test/', seat))
    expect(url.search).toBe('')
    expect(readSeatHash(url.hash)).toEqual({ ...seat, name: 'رهف' })
  })

  it('shows every gate when no guest is named, and refuses a broken link', () => {
    expect(readSeatHash(new URL(seatLink('https://x.test/', { ...seat, guests: [] })).hash)?.guests).toHaveLength(3)
    expect(readSeatHash('')).toBeNull()
    expect(readSeatHash('#seat?z=A%20%7C%20B&r=0&s=1')).toBeNull()
    expect(readSeatHash('#seat?r=1&s=1')).toBeNull()
  })
})
