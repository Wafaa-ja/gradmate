import stationsFile from '../data/stations.json'
import graduatesFile from '../data/graduates.json'
import { DESTINATIONS, STATION_DESTINATION, seatNodeId, type Destination } from '../data/campus'
import { COLLEGES, degreeLevel, glbZoneNode } from '../data/colleges'
import type { Graduate, Station, StationsFile } from '../data/types'
import type { Profile } from '../state/store'

export const DATA = stationsFile as unknown as StationsFile
export const STATIONS: Station[] = [...DATA.stations].sort((a, b) => a.order - b.order)
export const GRADUATES = graduatesFile as unknown as Graduate[]
export const TZ = DATA.meta.timezone // Asia/Riyadh

/** Riyadh has no DST: UTC+3 all year. Station times in the data are Riyadh local times. */
const RIYADH_OFFSET = '+03:00'
export function riyadhTime(local: string): number {
  return Date.parse(local.length === 16 ? `${local}:00${RIYADH_OFFSET}` : `${local}${RIYADH_OFFSET}`)
}

export const CEREMONY_AT = riyadhTime(`${DATA.meta.ceremony.date}T${DATA.meta.ceremony.start}`)

/** "now", honouring the date override (stored as a Riyadh-local "YYYY-MM-DDTHH:mm"). */
export function nowMs(override: string | null): number {
  return override ? riyadhTime(override.slice(0, 16)) : Date.now()
}

/**
 * The station the journey opens on.
 * Station windows overlap in the data (e.g. invitations stay open 1–15 April), so the rule is:
 * among stations open right now, pick the one that opened most recently (the newest task).
 * Before everything opens → station 1; after everything closes → the last station.
 */
export function todayStation(now: number): Station {
  const open = STATIONS.filter((s) => riyadhTime(s.opens_at) <= now && now <= riyadhTime(s.closes_at))
  if (open.length) return open.reduce((a, b) => (riyadhTime(b.opens_at) >= riyadhTime(a.opens_at) ? b : a))
  const next = STATIONS.find((s) => riyadhTime(s.opens_at) > now)
  return next ?? STATIONS[STATIONS.length - 1]
}

/** A mission can be ticked off only once it has opened (late is fine). */
export function hasOpened(s: Station, now: number): boolean {
  return now >= riyadhTime(s.opens_at)
}

/** Received letters stay sealed until the ceremony's date. */
export function lettersSealed(now: number): boolean {
  return now < riyadhTime(`${DATA.meta.ceremony.date}T00:00`)
}

export type StationState = 'done' | 'today' | 'open' | 'upcoming' | 'closed'
export function stationState(s: Station, now: number, completed: string[], today: Station): StationState {
  if (completed.includes(s.id)) return 'done'
  if (s.id === today.id) return 'today'
  if (now < riyadhTime(s.opens_at)) return 'upcoming'
  if (now > riyadhTime(s.closes_at)) return 'closed'
  return 'open'
}

/** Pick the sample graduate whose record matches the profile (for seat, tickets, pickup day…). */
export function matchGraduate(p: Pick<Profile, 'gender' | 'college' | 'degree'>): Graduate | undefined {
  const g = p.gender === 'male' ? 'ذكر' : 'أنثى'
  return GRADUATES.find((x) => x.gender === g && x.college_code === p.college && degreeLevel(x.degree) === p.degree)
}

/** Sign-in for the demo: look a graduate up by student ID (case and spaces ignored). */
export function findGraduateByStudentId(id: string): Graduate | undefined {
  const key = id.trim().toLowerCase()
  if (!key) return undefined
  return GRADUATES.find((g) => g.student_id.toLowerCase() === key)
}

/** The profile a signed-in graduate gets: everything comes from their record, nothing is asked. */
export function profileFromGraduate(g: Graduate): Profile {
  return {
    name: g.name,
    gender: g.gender === 'أنثى' ? 'female' : 'male',
    college: g.college_code,
    degree: degreeLevel(g.degree),
    graduateId: g.graduate_id,
    resident: g.kfupm_resident,
  }
}

export function graduateOf(p: Profile | null): Graduate | undefined {
  if (!p) return undefined
  return (p.graduateId && GRADUATES.find((g) => g.graduate_id === p.graduateId)) || matchGraduate(p)
}

export interface ResolvedDest {
  dest: Destination
  node: string
  /** Walk the procession sequence on the way (no station uses it now; kept for the walker) */
  procession: boolean
}

/** Where a station takes this graduate. null → online step, no walking. */
export function resolveDestination(stationId: string, p: Profile | null): ResolvedDest | null {
  if (!p) return null
  const entry = STATION_DESTINATION[stationId]
  if (!entry) return null
  const pick = entry[p.gender]
  const key = pick && typeof pick === 'object' ? (p.resident ? pick.resident : pick.commuter) : pick
  if (!key) return null
  if (key === 'seat') {
    const zone = glbZoneNode(p.college, p.gender, p.degree)
    const college = COLLEGES[p.college]
    return {
      node: seatNodeId(zone),
      procession: false,
      dest: {
        id: 'seat',
        node: seatNodeId(zone),
        kind: 'stadium',
        approx: false,
        source: 'Seating plan V5 via the stadium GLB seat zones',
        label: { ar: `منطقة جلوس ${college.ar}`, en: `${college.en} seating zone` },
      },
    }
  }
  const dest = DESTINATIONS[key]
  return { dest, node: dest.node, procession: false }
}

/** Item collected when a station is marked done (shown in the locker). */
export const STATION_ITEM: Record<string, string> = {
  'gown-pickup': 'gown',
  invitations: 'invitations',
  ceremony: 'certificate',
}
