import { DAY_LINES, DAY_PLACES, DROP_OFF, routeFor, type DayRoute } from '../data/ceremonyDay'
import { NODES, PROCESSION_SEQUENCE, SEAT_ZONES, seatNodeId } from '../data/campus'
import { glbZoneNode } from '../data/colleges'
import type { Label } from '../data/campus'
import type { Profile } from '../state/store'
import { DATA, STATIONS, riyadhTime, graduateOf } from './stations'

/**
 * The graduate's ceremony day, as six steps (pure: no React, no three.js).
 * Everything comes from data: the route (gender + KFUPM residency → start, stop, bus line) from
 * ceremony-day.json, the times from stations.json, the gates and procession from the stadium map.
 *
 *   picked up at the housing / parking stop → bus to Building 60 → in through the male or female
 *   graduates gate → find my seat (the graduate chooses) and sit → the procession around the
 *   field → out through the exit gate at the south-east (the team's procession route image).
 */

export type Vec = { x: number; y: number; z: number }

/** The chosen chair; row and number when it came from the seating plan. */
export type Chair = { x: number; z: number; row?: number; number?: number }

export type Leg =
  /** walk the campus / stadium network to a node (via = scripted sequence, e.g. the procession) */
  | { kind: 'walk'; to: string; via?: string[] }
  /** walk exact points (through a gate, out of the chair row) */
  | { kind: 'path'; points: Vec[]; closeUp: boolean }
  /** ride a bus line from its first to its last point */
  | { kind: 'bus'; line: string }
  /** stay put for a moment (waiting for the bus, seated, standing up) */
  | { kind: 'wait'; ms: number; pose: 'stand' | 'sit'; closeUp: boolean; faceStage?: boolean }
  /** open "Find my seat", let the graduate choose, then sit there (no walking between chairs) */
  | { kind: 'seat'; chair: Chair | null }

export type StepId = 'pickup' | 'bus' | 'enter' | 'seat' | 'procession' | 'exit'

export interface DayStep {
  id: StepId
  /** Riyadh time this step happens at (ms), when the data gives one */
  at: number | null
  /** true when `at` is a deadline ("before 5:00 pm") rather than a start time */
  before: boolean
  place: Label
  legs: Leg[]
}

export interface DayPlan {
  route: DayRoute
  startNode: string
  lineColor: string
  steps: DayStep[]
  /** the graduates gate for their gender: outside node, and the walk in from it */
  gate: { outside: string; inside: string[] }
  /** place in the procession (college_order_in_march), when the record has one */
  marchOrder: number | null
  chair: Chair | null
}

/** Rows face the stage (west, −x); the gap behind a row is half a row spacing to the east. */
const ROW_GAP = 0.365

/** The male graduates gate is on the west side, the female graduates gate on the east (stadium gates map). */
export const GENDER_GATE = {
  male: { outside: 'ex_m_out', inside: ['ex_m', 'mx3', 'mx2', 'mx1', 'w_30'] },
  female: { outside: 'ex_f_out', inside: ['ex_f', 'fx2', 'fx1', 'e_21'] },
} as const

/** The first half of the procession: east lane north, north lane west, down to the stage front. */
export const PROCESSION_LAP = PROCESSION_SEQUENCE.slice(0, PROCESSION_SEQUENCE.indexOf('stage_front') + 1)
/**
 * After the stage front, everyone continues down the west lane, east along the south lane, and
 * curves out through the exit gate at the south-east (procession route image: بوابة الخروج).
 */
export const WAY_OUT = PROCESSION_SEQUENCE.slice(PROCESSION_SEQUENCE.indexOf('stage_front'))
const EXIT_LABEL: Label = { ar: 'بوابة الخروج', en: 'exit gate' }

const GATE_LABEL: Record<'male' | 'female', Label> = {
  male: { ar: 'بوابة الخريجين (الغربية)', en: 'Male graduates gate (west)' },
  female: { ar: 'بوابة الخريجات (الشرقية)', en: 'Female graduates gate (east)' },
}
const PROCESSION_LABEL: Label = { ar: 'مسار المسيرة حول الملعب', en: 'Procession around the field' }

const station = (id: string) => STATIONS.find((s) => s.id === id)!
const at = (n: string): Vec => ({ x: NODES[n].x, y: NODES[n].y ?? 0, z: NODES[n].z })

export function dayPlan(profile: Profile, chair: Chair | null): DayPlan {
  const route = routeFor(profile.gender, profile.resident)
  const line = DAY_LINES[route.line]
  const grad = graduateOf(profile)
  const zone = glbZoneNode(profile.college, profile.gender, profile.degree)
  const aisle = NODES[seatNodeId(zone)]
  const zoneInfo = SEAT_ZONES.find((z) => z.node === zone)!
  const gate = GENDER_GATE[profile.gender]

  // standing up for the procession: step back into the gap behind the row, along it to the aisle.
  // The walk stops in the aisle level with the chair: the procession route then carries on from
  // there in whichever direction is shorter (going on to the aisle's node at the stage end of the
  // section first made graduates double back east towards the procession start).
  const y = aisle.y ?? 0
  const outOfRow: Vec[] = chair
    ? [
        { x: chair.x + ROW_GAP, y, z: chair.z },
        { x: chair.x + ROW_GAP, y, z: zoneInfo.aisleZ },
      ]
    : []

  const buses = station('buses')
  const gateStation = station('gate')
  const row = chair?.row ?? grad?.seat_row
  const num = chair?.number ?? grad?.seat_number
  const seatLabel: Label =
    row != null && num != null ? { ar: `الصف ${row} · المقعد ${num}`, en: `Row ${row} · Seat ${num}` } : { ar: 'منطقة كليتك', en: 'Your college section' }

  const steps: DayStep[] = [
    {
      id: 'pickup',
      at: riyadhTime(buses.opens_at),
      before: false,
      place: DAY_PLACES[route.board].label,
      legs: [
        { kind: 'wait', ms: 1100, pose: 'stand', closeUp: false },
        { kind: 'walk', to: route.board },
      ],
    },
    { id: 'bus', at: riyadhTime(buses.closes_at), before: true, place: DAY_PLACES[DROP_OFF].label, legs: [{ kind: 'bus', line: route.line }] },
    {
      id: 'enter',
      at: riyadhTime(gateStation.closes_at),
      before: true,
      place: GATE_LABEL[profile.gender],
      legs: [
        { kind: 'walk', to: gate.outside },
        { kind: 'path', points: gate.inside.map(at), closeUp: false },
      ],
    },
    {
      id: 'seat',
      at: null,
      before: false,
      place: seatLabel,
      legs: [
        { kind: 'seat', chair },
        { kind: 'wait', ms: 2600, pose: chair ? 'sit' : 'stand', closeUp: !!chair, faceStage: true },
      ],
    },
    {
      id: 'procession',
      at: riyadhTime(`${DATA.meta.ceremony.date}T${DATA.meta.ceremony.start}`),
      before: false,
      place: PROCESSION_LABEL,
      legs: [
        ...(chair
          ? ([
              { kind: 'wait', ms: 900, pose: 'stand', closeUp: true, faceStage: true },
              { kind: 'path', points: outOfRow, closeUp: true },
            ] satisfies Leg[])
          : []),
        // join at the first bend (pr_curve): the start marker sits beside the spine, and walking
        // to it first meant a small U-turn
        { kind: 'walk', to: 'stage_front', via: PROCESSION_LAP.slice(1) },
      ],
    },
    {
      id: 'exit',
      at: null,
      before: false,
      place: EXIT_LABEL,
      legs: [{ kind: 'walk', to: 'pexit_out', via: WAY_OUT }],
    },
  ]

  return {
    route,
    startNode: route.start,
    lineColor: line.color,
    steps,
    gate: { outside: gate.outside, inside: [...gate.inside] },
    marchOrder: grad?.college_order_in_march ?? null,
    chair,
  }
}

/** Bus line points as 3D points (on the road surface). */
export function linePoints(lineId: string): Vec[] {
  return DAY_LINES[lineId].points.map((p) => ({ x: p.x, y: 0, z: p.z }))
}
