/**
 * CAMPUS DATA — walkable network, destinations, buildings and map labels.
 *
 * Coordinate system (shared with the stadium GLB exported from the team's Blender v05 model):
 *   x = east (metres), z = SOUTH (metres), y = up. North is −z. Origin = stadium centre.
 *
 * Sources and honesty rules
 * - Everything INSIDE the stadium (lanes, aisles, gates, exits, zones) is taken from the
 *   GLB node positions, which the team built from the official seating plan V5, the procession
 *   route image and the stadium gates map. See reference/ for the images.
 * - Outside the stadium, B54, B60 and parkings 54/59/60 follow the relative layout of the
 *   official "KFUPM Stadium — Gates, Exits & Parking" schematic (itself "not to scale").
 * - Any place NOT shown on a supplied map is marked `approx: true`. The UI labels these as
 *   approximate. Replace their coordinates when real positions are known (see README).
 * - Roads/walkways outside are a schematic network, not surveyed campus routes.
 */

import { DAY_LINES, DAY_PLACES } from './ceremonyDay'

export type Area = 'campus' | 'stadium'

export interface NavNode {
  id: string
  x: number
  z: number
  /** Ground height in metres (field surface is 0.1, stage deck 1.3). Default 0. */
  y?: number
  /** Set on nodes that sit exactly on a doorway / gate threshold. */
  portal?: string
}

export interface Label {
  ar: string
  en: string
}

/**
 * Stadium rim (from GLB: web_stands_rim bbox ±86 × ±53). The stands form a rounded rectangle,
 * so a superellipse (power 4) is used for inside/outside tests rather than an ellipse.
 */
export const STADIUM_RIM = { rx: 86, rz: 53 }
export function insideStadium(x: number, z: number): boolean {
  return (x / STADIUM_RIM.rx) ** 4 + (z / STADIUM_RIM.rz) ** 4 < 1
}

const F = 0.1 // field surface height

// ───────────────────────────── nodes ─────────────────────────────
const nodeList: NavNode[] = [
  // Procession lanes (route_procession mesh in the GLB): west lane in front of the stage,
  // north lane through the procession gate, east lane, south lane.
  { id: 'nw', x: -43.5, z: -34.5 },
  { id: 'pgate', x: 11.5, z: -34.5 }, // procession gate (anchor_procession_gate)
  { id: 'sp_n', x: 45, z: -34.5 },
  { id: 'ne', x: 58.5, z: -34.5 },
  { id: 'e_mid', x: 58.5, z: 0 },
  { id: 'e_18', x: 58.5, z: 18 },
  { id: 'e_21', x: 58.5, z: 21 },
  { id: 'se', x: 58.5, z: 34.5 },
  { id: 'g3_lane', x: 48, z: 34.5 },
  { id: 'sp_s', x: 45, z: 34.5 },
  { id: 's_mid', x: 0, z: 34.5 },
  { id: 'sw', x: -43.5, z: 34.5 },
  { id: 'w_30', x: -43.5, z: 30 },
  { id: 'stage_front', x: -43.5, z: 0 }, // west lane, passing in front of the stage (nobody goes up)
  // Procession start (anchor_route_start) and the curve onto the east lane
  { id: 'pr_start', x: 43, z: 26, y: F },
  { id: 'pr_curve', x: 51.5, z: 23.5 },
  // East seating spine (student entrance is on the east; aisles run west between zone bands)
  { id: 'sp_m306', x: 45, z: -30.6, y: F },
  { id: 'sp_m236', x: 45, z: -23.6, y: F },
  { id: 'sp_m153', x: 45, z: -15.3, y: F },
  { id: 'sp_m103', x: 45, z: -10.3, y: F },
  { id: 'sp_m515', x: 45, z: -5.15, y: F },
  { id: 'sp_105', x: 45, z: 1.05, y: F },
  { id: 'sp_725', x: 45, z: 7.25, y: F },
  { id: 'sp_1755', x: 45, z: 17.55, y: F },
  { id: 'sp_26', x: 45, z: 26, y: F },
  // East Gate (3) tunnel through the stands — the only graduate entrance (stations.json, station 8)
  { id: 'g3_in', x: 48, z: 40 },
  { id: 'g3', x: 48, z: 55, portal: 'gate3' },
  { id: 'g3_out', x: 48, z: 64 },
  // Male exit (exit_male_path_inside / outside in the GLB)
  { id: 'mx1', x: -52, z: 32 },
  { id: 'mx2', x: -62, z: 34.5 },
  { id: 'mx3', x: -71, z: 37 },
  { id: 'ex_m', x: -85.5, z: 30.7, portal: 'exitMale' },
  { id: 'ex_m_out', x: -98, z: 30 },
  // Female exit (exit_female_path_inside / outside)
  { id: 'fx1', x: 66, z: 23 },
  { id: 'fx2', x: 74, z: 25.5 },
  { id: 'ex_f', x: 86.7, z: 28, portal: 'exitFemale' },
  { id: 'ex_f_out', x: 98, z: 28 },
  // Procession exit gate (anchor_procession_exit)
  { id: 'px1', x: 72, z: 37.5 },
  { id: 'pexit', x: 89, z: 48, portal: 'processionExit' },
  { id: 'pexit_out', x: 98, z: 56 },

  // Walkway ring just outside the stadium concourse (concourse = ±90 × ±57 in the GLB)
  { id: 'a_se', x: 98, z: 64 },
  { id: 'a_s', x: 0, z: 64 },
  { id: 'g4_out', x: -48, z: 64 },
  { id: 'a_sw', x: -98, z: 64 },
  { id: 'a_w', x: -98, z: 0 },
  { id: 'a_nw', x: -98, z: -64 },
  { id: 'a_n', x: 0, z: -64 },
  { id: 'a_ne', x: 98, z: -64 },
  { id: 'a_e', x: 98, z: 0 },

  // Schematic campus roads (sidewalk nodes). Not surveyed.
  { id: 'R_se', x: 116, z: 85 },
  { id: 'R_e30', x: 116, z: 30 },
  { id: 'R_e0', x: 116, z: 0 },
  { id: 'R_em60', x: 116, z: -60 },
  { id: 'R_ne', x: 116, z: -120 },
  { id: 'R_n0', x: 0, z: -120 },
  { id: 'R_nm60', x: -60, z: -120 },
  { id: 'R_nw', x: -150, z: -120 },
  { id: 'R_n303', x: -190, z: -120 },
  { id: 'R_w0', x: -150, z: 0 },
  { id: 'R_sw', x: -150, z: 85 },
  { id: 'R_w150', x: -150, z: 150 },
  { id: 'R_s0', x: 0, z: 85 },
  { id: 'R_e140', x: 116, z: 140 },
  { id: 'R_e245', x: 116, z: 245 },

  // Destinations outside
  { id: 'start', x: 134, z: 30 }, // journey start point (schematic)
  { id: 'b54_door', x: 121, z: 140, portal: 'b54' }, // Building 54 west façade (entrance position approximate)
  { id: 'b68_door', x: -60, z: -139, portal: 'b68' }, // Building 68 — APPROXIMATE (not on supplied maps)
  // Ceremony-day places (parkings, housing, bus stops, Building 60 drop-off, gathering point),
  // traced from the transport map — see ceremony-day.json and ceremonyDay.ts
  ...Object.values(DAY_PLACES).map((p) => ({ id: p.id, x: p.x, z: p.z })),
]

// ───────────────────────────── seat zones ─────────────────────────────
/**
 * Arrival point for each GLB seat zone: the aisle beside the zone, at the zone's centre.
 * Male bands (GLB bbox x −13.4…42.8) use the aisle gap next to them; both female rows use the
 * aisle between the undergraduate and postgraduate rows (z = −23.6).
 */
export const SEAT_ZONES: { node: string; x: number; aisleZ: number }[] = [
  { node: 'zone_male__petroleum__geosciences', x: 14.7, aisleZ: -10.3 },
  { node: 'zone_male__chemicals__materials', x: 14.7, aisleZ: -10.3 },
  { node: 'zone_male__design__built_environment', x: 14.7, aisleZ: -5.15 },
  { node: 'zone_male__business', x: 14.7, aisleZ: 1.05 },
  { node: 'zone_male__computing__mathematics', x: 14.7, aisleZ: 7.25 },
  { node: 'zone_male__engineering__physics', x: 14.7, aisleZ: 17.55 },
  { node: 'zone_female_postgraduate__business', x: 24.4, aisleZ: -23.6 },
  { node: 'zone_female_postgraduate__chemicals__materials', x: 5.3, aisleZ: -23.6 },
  { node: 'zone_female_postgraduate__computing__mathematics', x: -6.8, aisleZ: -23.6 },
  { node: 'zone_female_postgraduate__design__built_environment', x: 15.5, aisleZ: -23.6 },
  { node: 'zone_female_postgraduate__engineering__physics', x: 31.1, aisleZ: -23.6 },
  { node: 'zone_female_postgraduate__petroleum__geosciences', x: 35.4, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__business', x: 28.7, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__chemicals__materials', x: 20.9, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__computing__mathematics', x: -5.2, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__design__built_environment', x: 36.9, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__engineering__physics', x: 9.6, aisleZ: -23.6 },
  { node: 'zone_female_undergraduate__petroleum__geosciences', x: 33.8, aisleZ: -23.6 },
]

const AISLE_SPINE: Record<string, string> = {
  '-23.6': 'sp_m236',
  '-10.3': 'sp_m103',
  '-5.15': 'sp_m515',
  '1.05': 'sp_105',
  '7.25': 'sp_725',
  '17.55': 'sp_1755',
}

export function seatNodeId(zoneNode: string): string {
  return `seat:${zoneNode}`
}

// Seat arrival nodes, chained along each aisle from the spine westwards (no duplicate overlapping edges).
const seatEdges: [string, string][] = []
{
  const byAisle = new Map<number, { id: string; x: number }[]>()
  for (const z of SEAT_ZONES) {
    const id = seatNodeId(z.node)
    // two zones can share an arrival point (e.g. two male bands on one aisle) — keep each id
    nodeList.push({ id, x: z.x, z: z.aisleZ, y: F })
    const arr = byAisle.get(z.aisleZ) ?? []
    arr.push({ id, x: z.x })
    byAisle.set(z.aisleZ, arr)
  }
  for (const [z, arr] of byAisle) {
    arr.sort((a, b) => b.x - a.x) // east → west
    // co-located arrival points (two male bands sharing an aisle) get a zero-length link;
    // the route builder drops zero-length segments.
    let prev = AISLE_SPINE[String(z)]
    for (const a of arr) {
      seatEdges.push([prev, a.id])
      prev = a.id
    }
  }
}

// ───────────────────────────── edges ─────────────────────────────
export type Edge = [string, string] | [string, string, 'oneway']

const chain = (...ids: string[]): [string, string][] => ids.slice(1).map((id, i) => [ids[i], id])
/** One-way chain: exits only lead OUT of the stadium (graduates enter through East Gate 3 only). */
const oneway = (...ids: string[]): Edge[] => ids.slice(1).map((id, i) => [ids[i], id, 'oneway'])

export const EDGES: Edge[] = [
  // procession lanes (closed loop around the seating)
  ...chain('nw', 'pgate', 'sp_n', 'ne', 'e_mid', 'e_18', 'e_21', 'se', 'g3_lane', 'sp_s', 's_mid', 'sw', 'w_30', 'stage_front', 'nw'),
  ...chain('pr_start', 'pr_curve', 'e_18'),
  ['pr_start', 'sp_26'],
  // graduates coming down the seating spine join the procession at its first bend, not by
  // stepping back to the start marker beside the spine and turning round
  ['sp_26', 'pr_curve'],
  // seating spine
  ...chain('sp_n', 'sp_m306', 'sp_m236', 'sp_m153', 'sp_m103', 'sp_m515', 'sp_105', 'sp_725', 'sp_1755', 'sp_26', 'sp_s'),
  ...seatEdges,
  // East Gate (3) tunnel
  ...chain('g3_lane', 'g3_in', 'g3', 'g3_out'),
  // exits (one-way out)
  ...oneway('w_30', 'mx1', 'mx2', 'mx3', 'ex_m', 'ex_m_out'),
  ...oneway('e_21', 'fx1', 'fx2', 'ex_f', 'ex_f_out'),
  ...oneway('se', 'px1', 'pexit', 'pexit_out'),
  // ring outside the stadium
  ...chain('a_se', 'pexit_out', 'ex_f_out', 'a_e', 'a_ne', 'a_n', 'a_nw', 'a_w', 'ex_m_out', 'a_sw', 'g4_out', 'a_s', 'g3_out', 'a_se'),
  // ring ↔ roads
  ['a_se', 'R_se'], ['a_s', 'R_s0'], ['a_sw', 'R_sw'], ['a_e', 'R_e0'], ['a_w', 'R_w0'],
  ['a_ne', 'R_ne'], ['a_nw', 'R_nw'], ['a_n', 'R_n0'],
  // roads
  ...chain('R_e245', 'R_e140', 'R_se', 'R_e30', 'R_e0', 'R_em60', 'R_ne', 'R_n0', 'R_nm60', 'R_nw', 'R_n303'),
  ...chain('R_nw', 'R_w0', 'R_sw', 'R_w150'),
  ...chain('R_sw', 'R_s0', 'R_se'),
  // destination spurs
  ['R_e30', 'start'],
  ['R_e140', 'b54_door'],
  ['R_nm60', 'b68_door'],
  // ceremony day: start points → bus stops, and the Building 60 drop-off → gathering point → Gate 3
  ['p71', 'stop_g64'],
  ['stop_g64', 'R_n303'],
  ['m_housing', 'bus303'],
  ['R_n303', 'bus303'],
  ['f_housing', 'stop_900'],
  ['stop_900', 'R_w150'],
  ['school_pk', 'stop_school'],
  ['R_e245', 'school_pk'],
  ['b60_drop', 'gather'],
  ['gather', 'g3_out'],
  ['b60_drop', 'R_se'],
]

export const NODES: Record<string, NavNode> = Object.fromEntries(nodeList.map((n) => [n.id, n]))

/**
 * Scripted procession (station 10), from the official procession route image: from the start point,
 * north up the east lane, west through the procession gate, south past the front of the stage,
 * east along the south lane and out through the exit gate. The stage is never climbed.
 */
export const PROCESSION_SEQUENCE = ['pr_start', 'pr_curve', 'e_18', 'e_mid', 'ne', 'sp_n', 'pgate', 'nw', 'stage_front', 'sw', 's_mid', 'sp_s', 'g3_lane', 'se', 'px1', 'pexit', 'pexit_out']

export const START_NODE = 'start'

// ───────────────────────────── destinations ─────────────────────────────
export type DestKind = 'entrance' | 'parking' | 'bus' | 'gate' | 'stadium' | 'exit'

export interface Destination {
  id: string
  label: Label
  node: string
  kind: DestKind
  /** True when the position is NOT from a supplied map. */
  approx: boolean
  /** Where the station marker stands, when that is not where the walk ends. */
  markerNode?: string
  /** True when the building interior is not modelled: the graduate stops at the entrance. */
  stopAtEntrance?: boolean
  source: string
}

export const DESTINATIONS: Record<string, Destination> = {
  b54: { id: 'b54', node: 'b54_door', kind: 'entrance', approx: false, stopAtEntrance: true, label: { ar: 'مبنى 54 — غرفة 004', en: 'Building 54 — Room 004' }, source: 'Building B54 position from the stadium gates map; entrance side approximate' },
  b68: { id: 'b68', node: 'b68_door', kind: 'entrance', approx: true, stopAtEntrance: true, label: { ar: 'مبنى 68 — غرفة 1-002', en: 'Building 68 — Room 1-002' }, source: 'Not on supplied maps — approximate position' },
  ...Object.fromEntries(
    Object.values(DAY_PLACES).map((p) => [
      p.id,
      { id: p.id, node: p.id, kind: p.kind === 'parking' ? 'parking' : p.kind === 'stop' ? 'bus' : 'entrance', approx: p.approx, label: p.label, source: 'Transport map (reference/transport-map.webp), distances shortened — see ceremony-day.json' } as Destination,
    ]),
  ),
  gate3: { id: 'gate3', node: 'g3_out', kind: 'gate', approx: false, label: { ar: 'البوابة الشرقية (3)', en: 'East Gate (3)' }, source: 'Stadium gates map + GLB gate_3' },
  prStart: { id: 'prStart', node: 'pr_start', kind: 'stadium', approx: false, label: { ar: 'نقطة بداية المسيرة', en: 'Procession start' }, source: 'Procession route image + GLB anchor_route_start' },
  procession: { id: 'procession', node: 'pexit_out', markerNode: 's_mid', kind: 'stadium', approx: false, label: { ar: 'مسار المسيرة', en: 'Procession route' }, source: 'Procession route image' },
  exitMale: { id: 'exitMale', node: 'ex_m_out', kind: 'exit', approx: false, label: { ar: 'مخرج الخريجين', en: 'Male graduates exit' }, source: 'Stadium gates map + GLB exit_male' },
  exitFemale: { id: 'exitFemale', node: 'ex_f_out', kind: 'exit', approx: false, label: { ar: 'مخرج الخريجات', en: 'Female graduates exit' }, source: 'Stadium gates map + GLB exit_female' },
  processionExit: { id: 'processionExit', node: 'pexit_out', kind: 'exit', approx: false, label: { ar: 'بوابة الخروج', en: 'Exit gate' }, source: 'Procession route image (بوابة الخروج) + GLB procession exit' },
}

/**
 * Which destination each station walks to. `null` = an online step with no physical location
 * (stations.json gives location "إلكتروني" or none): the sheet opens without walking.
 * 'seat' is resolved per graduate from their college / gender / degree.
 */
/** A destination that depends on whether the graduate lives on campus (KFUPM portal data). */
export type DestPick = string | null | { resident: string; commuter: string }

export const STATION_DESTINATION: Record<string, { male: DestPick; female: DestPick }> = {
  'graduation-status': { male: null, female: null },
  'gown-schedule': { male: null, female: null },
  'gown-pickup': { male: 'b54', female: 'b68' },
  invitations: { male: null, female: null },
  rehearsal: { male: 'prStart', female: 'prStart' },
  // where the graduate leaves the car (or, living on campus, their housing) and boards the bus
  parking: { male: { resident: 'm_housing', commuter: 'p71' }, female: { resident: 'f_housing', commuter: 'school_pk' } },
  buses: { male: { resident: 'bus303', commuter: 'stop_g64' }, female: { resident: 'stop_900', commuter: 'stop_school' } },
  gate: { male: 'gate3', female: 'gate3' },
  seating: { male: 'seat', female: 'seat' },
  ceremony: { male: 'procession', female: 'procession' },
  // everyone leaves the procession through the south-east exit gate (procession route image)
  after: { male: 'processionExit', female: 'processionExit' },
}

// ───────────────────────────── buildings & context ─────────────────────────────
export interface BuildingDef {
  id: string
  label: Label
  /** centre x, z; footprint width (x) and depth (z) in metres; height */
  x: number
  z: number
  w: number
  d: number
  h: number
  floors: number
  /** side carrying the arcade/entrance */
  front: 'n' | 's' | 'e' | 'w'
  approx: boolean
  rotation?: number
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'b54', label: { ar: 'مبنى 54', en: 'Building 54' }, x: 165, z: 140, w: 80, d: 64, h: 15, floors: 3, front: 'w', approx: false },
  { id: 'b60', label: { ar: 'مبنى 60', en: 'Building 60' }, x: 75, z: 125, w: 62, d: 52, h: 12, floors: 2, front: 'n', approx: false },
  { id: 'b68', label: { ar: 'مبنى 68 (موقع تقريبي)', en: 'Building 68 (approx.)' }, x: -60, z: -172, w: 80, d: 54, h: 15, floors: 3, front: 's', approx: true },
  // housing where on-campus graduates start the day; the place node is at the front door
  housingBlock('m_housing', 's', 46, 26),
  housingBlock('f_housing', 'n', 50, 28),
]

/** A housing block behind its ceremony-day place, front door facing the place node. */
function housingBlock(id: string, front: 'n' | 's', w: number, d: number): BuildingDef {
  const p = DAY_PLACES[id]
  const dz = front === 's' ? -(d / 2 + 10) : d / 2 + 10
  return { id, label: p.label, x: p.x, z: p.z + dz, w, d, h: 12, floors: 3, front, approx: p.approx }
}

export interface LotDef {
  id: string
  label: Label
  x: number
  z: number
  w: number
  d: number
  approx: boolean
}

/** Only the parkings the graduate's day uses: Parking 71 (men off campus) and the schools parking (women off campus). */
export const LOTS: LotDef[] = [
  ...Object.values(DAY_PLACES)
    .filter((p) => p.kind === 'parking')
    .map((p) => ({ id: p.id, label: p.label, x: p.x, z: p.z, w: 64, d: 40, approx: p.approx })),
]

/** Visual roads (asphalt strips) — schematic. [x1, z1, x2, z2] */
const BASE_ROADS: [number, number, number, number][] = [
  [116, -150, 116, 280],
  [-245, -120, 116, -120],
  [-150, -150, -150, 200],
  [-245, 85, 240, 85],
]

const onBaseRoad = (x: number, z: number) =>
  BASE_ROADS.some(([x1, z1, x2, z2]) => {
    const dx = x2 - x1
    const dz = z2 - z1
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(x - (x1 + t * dx), z - (z1 + t * dz)) < 6
  })

/** The ceremony-day buses drive on roads too (segments not already on a base road). */
export const ROADS: [number, number, number, number][] = [
  ...BASE_ROADS,
  ...Object.values(DAY_LINES).flatMap((l) =>
    l.points
      .slice(1)
      .map((b, i): [number, number, number, number] => [l.points[i].x, l.points[i].z, b.x, b.z])
      .filter(([x1, z1, x2, z2]) => !(onBaseRoad(x1, z1) && onBaseRoad(x2, z2))),
  ),
]

export const MAP_BOUNDS = { minX: -470, maxX: 260, minZ: -280, maxZ: 340 }

/** KFUPM Tower landmark on the academic hill — silhouette from campus photos, position approximate. */
export const TOWER = { x: -530, z: -40 }
