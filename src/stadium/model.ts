import type { Profile } from '../state/store'
import { COLLEGES } from '../data/colleges'

export interface Seat { id: string; zone: string; x: number; y: number; z: number; rotation: number; row?: number; number?: number }
export interface SeatingData { source: string; numbering: string; chairs: Seat[]; terraces: Seat[]; zones: { id: string; count: number; x: number; z: number }[] }
export function profileZone(profile: Profile): string {
  const group = profile.gender === 'male' ? 'Male' : profile.degree === 'bachelor' ? 'Female undergraduate' : 'Female postgraduate'
  return `${group} | ${COLLEGES[profile.college].glb}`
}
export function zoneLabel(id: string, ar: boolean): string {
  if (!ar) return id
  const [group, college] = id.split(' | ')
  return `${group === 'Male' ? 'الخريجون' : group === 'Female undergraduate' ? 'الخريجات · بكالوريوس' : 'الخريجات · دراسات عليا'} — ${Object.values(COLLEGES).find(c => c.glb === college)?.ar ?? college}`
}
export function findSeat(data: SeatingData, zone: string, row: number, number: number) {
  return data.chairs.find(s => s.zone === zone && s.row === row && s.number === number) ?? null
}
/** The supplied plan defines college/gender/degree allocations, not live availability. */
export function eligibleZone(profile: Profile | null, zone: string): boolean {
  return !!profile && profileZone(profile) === zone
}
export function zoneColor(zone: string): string {
  // Seating drawing colors, distinct from the procession-brand palette.
  const colors = {CEP:'#f42530',CCM:'#858585',KBS:'#2686cc',CDB:'#805326',CCH:'#ed7837',CPG:'#b41818'}
  const college=Object.values(COLLEGES).find(c => c.glb === zone.split(' | ')[1])
  return college ? colors[college.code] : '#84918c'
}
