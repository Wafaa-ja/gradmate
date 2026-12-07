import { t, fmtDate } from '../i18n/strings'
import { COLLEGES } from '../data/colleges'
import type { Lang, Station } from '../data/types'
import type { Profile } from '../state/store'
import { DETAIL_LABELS, type StationView } from './localize'
import { graduateOf, resolveDestination, riyadhTime } from './stations'

export interface PersonalRow {
  label: string
  value: string
}

/**
 * The "For you" rows of a station: the graduate's gender-specific details plus what the sample
 * graduates file says about them (pickup day, tickets, seat, procession order).
 * Shared by the map's station sheet and the calendar's event sheet.
 */
export function personalDetails(station: Station, v: StationView, lang: Lang, profile: Profile): { rows: PersonalRow[]; notAllowed: string[] } {
  const id = station.id
  const rows: PersonalRow[] = []
  if (v.details) {
    for (const [k, val] of Object.entries(v.details)) {
      if (k === 'not_allowed') continue
      rows.push({ label: DETAIL_LABELS[k]?.[lang] ?? k, value: Array.isArray(val) ? val.join('، ') : val })
    }
  }
  const grad = graduateOf(profile)
  if (grad) {
    const resolved = resolveDestination(id, profile)
    if (id === 'gown-schedule') rows.push({ label: t(lang, 'pickupDay'), value: fmtDate(riyadhTime(`${grad.gown_pickup_date}T08:30`), lang, false) })
    if (id === 'invitations') rows.push({ label: t(lang, 'tickets'), value: String(grad.guest_tickets) })
    if (id === 'seating')
      rows.push(
        { label: t(lang, 'zone'), value: resolved?.dest.label[lang] ?? grad.seat_zone },
        { label: t(lang, 'row'), value: String(grad.seat_row) },
        { label: t(lang, 'seatNo'), value: String(grad.seat_number) },
      )
    if (id === 'rehearsal' || id === 'certificate')
      rows.push({ label: t(lang, 'marchOrder'), value: `${grad.march_group} · ${COLLEGES[profile.college][lang === 'ar' ? 'ar' : 'en']} #${grad.college_order_in_march}` })
  }
  const notAllowed = (v.details?.not_allowed as string[] | undefined) ?? []
  return { rows, notAllowed }
}
