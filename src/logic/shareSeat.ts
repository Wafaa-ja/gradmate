import { CATEGORIES, type GuestCategory } from './invites'

/** What a seat link carries. No guest names or phone numbers, and the first name only. */
export interface SharedSeat {
  name: string
  zone: string
  row: number
  number: number
  /** whose gates to show; every category when the graduate has not named guests yet */
  guests: GuestCategory[]
}

/** The data sits after "#", which the browser never sends to the server. */
export function seatLink(base: string, s: SharedSeat): string {
  const q = new URLSearchParams({ n: s.name.trim().split(/\s+/)[0] ?? '', z: s.zone, r: String(s.row), s: String(s.number), g: s.guests.join('.') })
  return `${base}#seat?${q}`
}

export function readSeatHash(hash: string): SharedSeat | null {
  if (!hash.startsWith('#seat?')) return null
  const q = new URLSearchParams(hash.slice('#seat?'.length))
  const zone = q.get('z') ?? ''
  const row = Number(q.get('r'))
  const number = Number(q.get('s'))
  if (!zone.includes(' | ') || zone.length > 80 || !Number.isInteger(row) || !Number.isInteger(number) || row < 1 || number < 1) return null
  const named = (q.get('g') ?? '').split('.').filter((g): g is GuestCategory => CATEGORIES.includes(g as GuestCategory))
  return { name: (q.get('n') ?? '').slice(0, 30), zone, row, number, guests: named.length ? [...new Set(named)] : [...CATEGORIES] }
}
