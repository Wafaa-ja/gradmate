import type { Lang } from '../data/types'
import { DATA, STATIONS, CEREMONY_AT, riyadhTime } from './stations'
import { fmtDate } from '../i18n/strings'

/**
 * Personal invitations, prepared from the locker.
 * Each graduate has two invitations (one guest each) plus one extra for attending the
 * rehearsal (rules from the invitations station in stations.json).
 */
export type GuestCategory = 'family' | 'individual' | 'accessible'
export type Relation = 'mother' | 'father' | 'spouse' | 'sibling' | 'relative' | 'friend' | 'other'

export interface Guest {
  slot: number // 0, 1 = standard invitations; 2 = the extra (rehearsal) invitation
  name: string
  phone: string // normalised digits, international form without '+', e.g. 9665XXXXXXXX
  relation: Relation
  category: GuestCategory
  note: string
  sentAt: string | null // ISO time the graduate sent it (null = saved as draft)
}

export const RELATIONS: Relation[] = ['mother', 'father', 'spouse', 'sibling', 'relative', 'friend', 'other']
export const CATEGORIES: GuestCategory[] = ['family', 'individual', 'accessible']
export const NOTE_MAX = 220
export const NAME_MAX = 60

const INVITATIONS = STATIONS.find((s) => s.id === 'invitations')!
const GATE = STATIONS.find((s) => s.id === 'gate') as unknown as {
  guests?: { arrival?: string; stadium_gates?: Record<string, string> }
}

/** How many invitations the graduate may send right now. */
export function inviteSlots(collected: string[]): number {
  return 2 + (collected.includes('extraInvite') ? 1 : 0)
}

/** Has the invitations window opened (or has the graduate already collected them)? */
export function invitationsAvailable(now: number, collected: string[]): boolean {
  return collected.includes('invitations') || now >= riyadhTime(INVITATIONS.opens_at)
}

/**
 * Normalise a phone number. Saudi mobiles may be typed as 05XXXXXXXX, 5XXXXXXXX,
 * 9665XXXXXXXX, +966 5X XXX XXXX or 009665…; other countries need the + / 00 prefix.
 * Returns international digits (no '+') or null when invalid.
 */
export function normalizePhone(input: string): string | null {
  // Arabic-Indic and Persian digits → Latin
  const latin = input.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  const plus = /^\s*(\+|00)/.test(latin)
  let d = latin.replace(/\D/g, '')
  if (latin.trim().startsWith('00')) d = d.slice(2)
  if (!plus) {
    if (/^05\d{8}$/.test(d)) return '966' + d.slice(1)
    if (/^5\d{8}$/.test(d)) return '966' + d
    if (/^9665\d{8}$/.test(d)) return d
    return null
  }
  if (d.startsWith('966')) return /^9665\d{8}$/.test(d) ? d : null
  return /^[1-9]\d{7,14}$/.test(d) ? d : null
}

/** Pretty phone for display: +966 5X XXX XXXX. */
export function formatPhone(digits: string): string {
  if (/^9665\d{8}$/.test(digits)) return `+966 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`
  return `+${digits}`
}

const GATE_EN: Record<GuestCategory, string> = {
  family: 'West Gate (1)',
  individual: 'North Gate (2)',
  accessible: 'South Gate (4)',
}

/** The stadium gate for a guest category, read from the gate station (Arabic) or its English overlay. */
export function guestGate(category: GuestCategory, lang: Lang): string {
  if (lang === 'en') return GATE_EN[category]
  const gates = Object.values(GATE.guests?.stadium_gates ?? {})
  return gates[CATEGORIES.indexOf(category)] ?? ''
}

export const RULES_AR: string[] = (INVITATIONS as unknown as { rules?: string[] }).rules ?? []

/** The message the graduate sends with the invitation. */
export function inviteMessage(g: Pick<Guest, 'name' | 'note' | 'category'>, from: string, lang: Lang): string {
  const when = fmtDate(CEREMONY_AT, lang)
  const venue = lang === 'ar' ? DATA.meta.ceremony.venue : 'the University Stadium (Building 36)'
  const gate = guestGate(g.category, lang)
  const note = g.note.trim()
  if (lang === 'ar') {
    return [
      `${g.name.trim()}، السلام عليكم ورحمة الله،`,
      `يسعدني ويشرفني حضورك حفل تخرجي من جامعة الملك فهد للبترول والمعادن — الدفعة ${DATA.meta.batch}.`,
      `📅 ${when}`,
      `📍 ${venue} — الدخول من ${gate}`,
      `🕔 يبدأ استقبال الضيوف الساعة 5:00 مساءً.`,
      note ? `\n«${note}»` : '',
      `\n${from}`,
      `\nتنبيه: الدعوة لشخص واحد، ولا يُسمح بدخول الأطفال دون الثامنة.`,
    ]
      .filter(Boolean)
      .join('\n')
  }
  return [
    `Dear ${g.name.trim()},`,
    `It would mean so much to have you at my graduation from KFUPM — Batch ${DATA.meta.batch}.`,
    `📅 ${when}`,
    `📍 ${venue} — enter through the ${gate}`,
    `🕔 Guest reception starts at 5:00 pm.`,
    note ? `\n"${note}"` : '',
    `\n${from}`,
    `\nPlease note: one guest per invitation; children under 8 are not admitted.`,
  ]
    .filter(Boolean)
    .join('\n')
}

/** Validates guests loaded from storage. */
export function sanitizeGuests(raw: unknown): Guest[] {
  if (!Array.isArray(raw)) return []
  const out: Guest[] = []
  const seen = new Set<number>()
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const g = r as Record<string, unknown>
    const slot = g.slot
    if (typeof slot !== 'number' || ![0, 1, 2].includes(slot) || seen.has(slot)) continue
    if (typeof g.name !== 'string' || !g.name.trim()) continue
    const phone = typeof g.phone === 'string' ? normalizePhone('+' + g.phone) : null
    if (!phone) continue
    seen.add(slot)
    out.push({
      slot,
      name: g.name.slice(0, NAME_MAX),
      phone,
      relation: RELATIONS.includes(g.relation as Relation) ? (g.relation as Relation) : 'other',
      category: CATEGORIES.includes(g.category as GuestCategory) ? (g.category as GuestCategory) : 'family',
      note: typeof g.note === 'string' ? g.note.slice(0, NOTE_MAX) : '',
      sentAt: typeof g.sentAt === 'string' && !Number.isNaN(Date.parse(g.sentAt)) ? g.sentAt : null,
    })
  }
  return out.sort((a, b) => a.slot - b.slot)
}
