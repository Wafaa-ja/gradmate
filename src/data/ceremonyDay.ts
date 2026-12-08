/**
 * Ceremony-day transport data (src/data/ceremony-day.json) in scene coordinates.
 *
 * Places and bus lines are traced in pixels on the team's transport map
 * (reference/transport-map.webp). `toScene` turns a pixel into metres in the scene frame
 * (x = east, z = south, origin = stadium centre): within `keep_within_m` of the stadium the map
 * is used 1:1; further out, distances are shortened by `factor_beyond` so the whole journey fits
 * the 3D map while every direction is kept. Points given as `m` are already in scene metres (the
 * last stretch into Building 60, which follows the stadium gates map instead).
 *
 * This module must not import campus.ts (campus.ts builds its walking nodes from these places).
 */
import file from './ceremony-day.json'
import type { Gender } from './types'
import type { Label } from './campus'

type Pt = { px?: number[]; m?: number[] }

export type DayPlaceKind = 'parking' | 'stop' | 'housing' | 'dropoff' | 'gather'

export interface DayPlace {
  id: string
  kind: DayPlaceKind
  x: number
  z: number
  approx: boolean
  label: Label
}

export interface DayLine {
  id: string
  color: string
  label: Label
  /** a branch shares the colour and name of its main line */
  branchOf: string | null
  points: { x: number; z: number }[]
}

export interface DayRoute {
  gender: Gender
  resident: boolean
  start: string
  board: string
  line: string
}

const { image, compression } = file.meta

export function toScene(p: Pt): { x: number; z: number } {
  if (p.m) return { x: p.m[0], z: p.m[1] }
  if (!p.px) throw new Error('ceremony-day.json: a point needs px or m')
  const dx = (p.px[0] - image.stadium_centre_px[0]) * image.metres_per_px
  const dz = (p.px[1] - image.stadium_centre_px[1]) * image.metres_per_px
  const r = Math.hypot(dx, dz)
  const keep = compression.keep_within_m
  if (r <= keep) return { x: dx, z: dz }
  const r2 = keep + (r - keep) * compression.factor_beyond
  return { x: (dx * r2) / r, z: (dz * r2) / r }
}

const round = (v: number) => Math.round(v * 10) / 10

export const DAY_PLACES: Record<string, DayPlace> = Object.fromEntries(
  file.places.map((p) => {
    const s = toScene(p as Pt)
    return [p.id, { id: p.id, kind: p.kind as DayPlaceKind, x: round(s.x), z: round(s.z), approx: p.approx, label: p.label }]
  }),
)

export const DAY_LINES: Record<string, DayLine> = Object.fromEntries(
  file.lines.map((l) => [
    l.id,
    {
      id: l.id,
      color: l.color,
      label: l.label,
      branchOf: (l as { branch_of?: string }).branch_of ?? null,
      points: l.path.map((p) => {
        const s = toScene(p as Pt)
        return { x: round(s.x), z: round(s.z) }
      }),
    },
  ]),
)

export const DAY_ROUTES: DayRoute[] = file.routes.map((r) => ({ ...r, gender: r.gender as Gender }))
export const DROP_OFF = file.drop_off
export const GATHER = file.gather

/** The route for this graduate: from their gender and KFUPM residency (both from the portal). */
export function routeFor(gender: Gender, resident: boolean): DayRoute {
  return DAY_ROUTES.find((r) => r.gender === gender && r.resident === resident) ?? DAY_ROUTES[0]
}
