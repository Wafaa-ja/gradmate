import { describe, expect, it } from 'vitest'
import { DAY_LINES, DAY_PLACES, DAY_ROUTES, DROP_OFF, routeFor, toScene } from '../data/ceremonyDay'
import { BUILDINGS, EDGES, NODES, insideStadium, seatNodeId } from '../data/campus'
import { aStar, buildGraph } from '../nav/graph'
import { glbZoneNode } from '../data/colleges'
import { dayPlan } from './dayPlan'
import { resolveDestination } from './stations'
import { profileFromGraduate, GRADUATES } from './stations'
import type { Profile } from '../state/store'

const g = buildGraph(NODES, EDGES)
const base: Profile = { name: 'x', gender: 'male', college: 'CCM', degree: 'bachelor', graduateId: null, resident: false }
const personas: Profile[] = [
  { ...base },
  { ...base, resident: true },
  { ...base, gender: 'female' },
  { ...base, gender: 'female', resident: true },
]

describe('ceremony day', () => {
  it('has exactly one route for each gender × residency, and the team decisions hold', () => {
    expect(DAY_ROUTES).toHaveLength(4)
    expect(routeFor('male', false)).toMatchObject({ start: 'p71', line: 'green' })
    expect(routeFor('male', true)).toMatchObject({ board: 'bus303', line: 'brown' })
    expect(routeFor('female', true)).toMatchObject({ start: 'f_housing', board: 'stop_900' }) // 900 = female housing
    expect(routeFor('female', false)).toMatchObject({ start: 'school_pk' }) // picked up at the schools parking
  })

  it('every bus line starts at its stop and ends at the Building 60 drop-off', () => {
    for (const r of DAY_ROUTES) {
      const pts = DAY_LINES[r.line].points
      const stop = DAY_PLACES[r.board]
      expect(Math.hypot(pts[0].x - stop.x, pts[0].z - stop.z), r.line).toBeLessThan(1)
      const end = pts[pts.length - 1]
      expect(Math.hypot(end.x - DAY_PLACES[DROP_OFF].x, end.z - DAY_PLACES[DROP_OFF].z)).toBeLessThan(1)
    }
  })

  it('bus lines never drive through a building or the stadium', () => {
    for (const line of Object.values(DAY_LINES)) {
      for (let i = 1; i < line.points.length; i++) {
        const a = line.points[i - 1]
        const b = line.points[i]
        for (let k = 0; k <= 50; k++) {
          const x = a.x + ((b.x - a.x) * k) / 50
          const z = a.z + ((b.z - a.z) * k) / 50
          expect(insideStadium(x, z), `${line.id} enters the stadium`).toBe(false)
          for (const bd of BUILDINGS) {
            const inside = Math.abs(x - bd.x) < bd.w / 2 && Math.abs(z - bd.z) < bd.d / 2
            expect(inside, `${line.id} crosses ${bd.id}`).toBe(false)
          }
        }
      }
    }
  })

  it('keeps directions when shortening far distances', () => {
    const p = toScene({ px: [130, 368] }) // Parking 71: far north-west of the stadium on the map
    expect(p.x).toBeLessThan(-300)
    expect(p.z).toBeLessThan(-150)
    expect(toScene({ px: [1190 + 100, 925] })).toEqual({ x: 100, z: 0 }) // near the stadium: 1:1
  })

  it('is six steps: picked up, bus, gender gate, find my seat, procession, exit — no stage, no certificate', () => {
    for (const p of personas) {
      expect(dayPlan(p, null).steps.map((s) => s.id)).toEqual(['pickup', 'bus', 'enter', 'seat', 'procession', 'exit'])
    }
    const nodes = dayPlan(base, null).steps.flatMap((s) => s.legs.flatMap((l) => (l.kind === 'walk' ? [l.to, ...(l.via ?? [])] : [])))
    expect(nodes.some((n) => NODES[n].x < -43.5 && Math.abs(NODES[n].z) < 20)).toBe(false) // never up on the stage
  })

  it('every walking leg of every persona is reachable, and all leave by the procession exit gate', () => {
    for (const p of personas) {
      const plan = dayPlan(p, null)
      const zone = glbZoneNode(p.college, p.gender, p.degree)
      let at = plan.startNode
      for (const step of plan.steps) {
        for (const leg of step.legs) {
          if (leg.kind === 'walk') {
            const target = leg.via ? leg.via[0] : leg.to
            expect(aStar(g, at, target), `${p.gender}/${p.resident}: ${at} → ${target}`).not.toBeNull()
            if (leg.via) expect(aStar(g, leg.via.at(-1)!, leg.to), `${p.gender}: tail to ${leg.to}`).not.toBeNull()
            at = leg.to
          }
          if (leg.kind === 'bus') at = DROP_OFF
          if (leg.kind === 'path' && step.id === 'enter') at = plan.gate.inside.at(-1)!
          if (leg.kind === 'seat') at = seatNodeId(zone)
        }
      }
      expect(at).toBe('pexit_out')
    }
  })

  it('follows the procession route image: east lane north, north lane west, west lane south, south lane east, out at the south-east', () => {
    const walk = dayPlan(base, null).steps.flatMap((s) => (s.id === 'procession' || s.id === 'exit' ? s.legs : []))
    const via = walk.flatMap((l) => (l.kind === 'walk' ? l.via ?? [] : []))
    const ids = via.filter((id, i) => via[i - 1] !== id)
    const p = (id: string) => NODES[id]
    const at = (id: string) => ids.indexOf(id)
    for (const id of ['pr_curve', 'e_mid', 'ne', 'pgate', 'nw', 'stage_front', 'sw', 's_mid', 'se', 'pexit']) expect(at(id), id).toBeGreaterThanOrEqual(0) // joins at the first bend, past the start marker
    expect(at('e_mid')).toBeLessThan(at('ne')) // north up the east lane…
    expect(at('ne')).toBeLessThan(at('pgate')) // …west along the north lane, past the procession gate…
    expect(at('nw')).toBeLessThan(at('sw')) // …south past the stage…
    expect(at('sw')).toBeLessThan(at('se')) // …east along the south lane…
    expect(p('pexit').x).toBeGreaterThan(p('se').x) // …and out at the south-east corner
    expect(p('pexit').z).toBeGreaterThan(p('se').z)
    // every step of the scripted route is a real path in the stadium network
    for (let i = 1; i < ids.length; i++) {
      expect(aStar(g, ids[i - 1], ids[i]), `${ids[i - 1]} → ${ids[i]}`).not.toBeNull()
    }
  })

  it('walks from Building 60 around the outside to the gender gate, then in through it', () => {
    for (const p of [base, { ...base, gender: 'female' as const }]) {
      const plan = dayPlan(p, null)
      expect(plan.gate.outside).toBe(p.gender === 'male' ? 'ex_m_out' : 'ex_f_out')
      // the walk there never cuts through the stadium (e.g. in by Gate 3 and out by the gate)
      const route = aStar(g, DROP_OFF, plan.gate.outside)!
      for (const id of route) expect(insideStadium(NODES[id].x, NODES[id].z), `${p.gender} passes ${id}`).toBe(false)
      // in through the gate: the gate's own path, walked the other way
      const chain = [plan.gate.outside, ...plan.gate.inside]
      for (let i = 1; i < chain.length; i++) {
        const linked = EDGES.some(([a, b]) => (a === chain[i] && b === chain[i - 1]) || (a === chain[i - 1] && b === chain[i]))
        expect(linked, `${chain[i - 1]} – ${chain[i]}`).toBe(true)
      }
    }
  })

  it('takes its times from stations.json: buses before 5:00 pm, the procession at the ceremony start (8:00 pm)', () => {
    const plan = dayPlan(base, null)
    const hhmm = (ms: number | null) => new Date(ms! + 3 * 3600_000).toISOString().slice(11, 16)
    expect(hhmm(plan.steps.find((s) => s.id === 'bus')!.at)).toBe('17:00')
    expect(hhmm(plan.steps.find((s) => s.id === 'procession')!.at)).toBe('20:00')
  })

  it('sits in the chosen chair facing the stage, then stands and leaves the row for the procession', () => {
    const plan = dayPlan({ ...base, gender: 'female' }, { x: -13, z: -29, row: 1, number: 4 })
    const seat = plan.steps.find((s) => s.id === 'seat')!
    expect(seat.legs[0]).toMatchObject({ kind: 'seat', chair: { x: -13, z: -29 } })
    expect(seat.legs[1]).toMatchObject({ kind: 'wait', pose: 'sit', faceStage: true })
    expect(seat.place.en).toBe('Row 1 · Seat 4')
    const out = plan.steps.find((s) => s.id === 'procession')!.legs.find((l) => l.kind === 'path')!
    if (out.kind === 'path') expect(out.points[0].x).toBeGreaterThan(-13) // steps back, away from the stage
    expect(plan.steps.find((s) => s.id === 'exit')!.legs.at(-1)).toMatchObject({ kind: 'walk', to: 'pexit_out' })
  })

  it('stations follow residency: parking and bus stop', () => {
    expect(resolveDestination('parking', personas[0])!.node).toBe('p71')
    expect(resolveDestination('buses', personas[1])!.node).toBe('bus303')
    expect(resolveDestination('parking', personas[2])!.node).toBe('school_pk')
    expect(resolveDestination('buses', personas[3])!.node).toBe('stop_900')
  })

  it('the KFUPM portal record carries residency into the profile', () => {
    const res = GRADUATES.find((x) => x.kfupm_resident)!
    expect(profileFromGraduate(res).resident).toBe(true)
    expect(GRADUATES.every((x) => typeof x.kfupm_resident === 'boolean')).toBe(true)
  })
})
