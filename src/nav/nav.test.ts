import { describe, expect, it } from 'vitest'
import { BUILDINGS, EDGES, LOTS, NODES, PROCESSION_SEQUENCE, SEAT_ZONES, seatNodeId, insideStadium } from '../data/campus'
import { COLLEGE_LIST, glbZoneNode } from '../data/colleges'
import { aStar, buildGraph, routeFrom, nodeVec } from './graph'
import { buildPath, sampleAt } from './path'
import { DEFAULT_MOTION, stepMotion, type MotionState } from './motion'
import report from '../../reference/kfupm_stadium_web_report.json'

const g = buildGraph(NODES, EDGES)

describe('campus network', () => {
  it('every node is connected to the start, and the start is reachable back from every node', () => {
    for (const id of Object.keys(NODES)) {
      expect(aStar(g, 'start', id), `unreachable: ${id}`).not.toBeNull()
      expect(aStar(g, id, 'start'), `stuck at: ${id}`).not.toBeNull()
    }
  })

  it('exits are one-way: no route enters the stadium through an exit', () => {
    const r = routeFrom(g, nodeVec(NODES.ex_f_out), seatNodeId('zone_male__business'))!
    expect(r.nodes).not.toContain('ex_f')
    expect(r.nodes).toContain('g3')
  })

  it('every GLB seat zone (from the export report) has an arrival node', () => {
    const zoneNames = Object.keys(report.zones).filter((z) => z.startsWith('Male') || z.startsWith('Female'))
    expect(SEAT_ZONES.length).toBe(zoneNames.length)
    for (const c of COLLEGE_LIST) {
      for (const [gender, degree] of [['male', 'bachelor'], ['female', 'bachelor'], ['female', 'graduate']] as const) {
        const node = seatNodeId(glbZoneNode(c.code, gender, degree))
        expect(NODES[node], node).toBeDefined()
      }
    }
  })

  it('no edge passes through a building or the stadium stands outside a gate tunnel', () => {
    const blocked = [...BUILDINGS]
    for (const [a, b] of EDGES) {
      const A = NODES[a]
      const B = NODES[b]
      for (let i = 0; i <= 40; i++) {
        const x = A.x + ((B.x - A.x) * i) / 40
        const z = A.z + ((B.z - A.z) * i) / 40
        for (const bd of blocked) {
          const inside = Math.abs(x - bd.x) < bd.w / 2 - 0.5 && Math.abs(z - bd.z) < bd.d / 2 - 0.5
          expect(inside, `edge ${a}-${b} crosses ${bd.id}`).toBe(false)
        }
      }
    }
    expect(LOTS.length).toBeGreaterThan(0)
  })

  it('stadium entry only happens through portals (gate 3, exits, procession exit)', () => {
    for (const [a, b] of EDGES) {
      const ia = insideStadium(NODES[a].x, NODES[a].z)
      const ib = insideStadium(NODES[b].x, NODES[b].z)
      if (ia !== ib) {
        expect(NODES[a].portal || NODES[b].portal, `edge ${a}-${b} crosses the stadium rim without a portal`).toBeTruthy()
      }
    }
  })
})

describe('routing', () => {
  it('reaches the East Gate from the start by the road network', () => {
    const r = routeFrom(g, nodeVec(NODES.start), 'g3_out')
    expect(r).not.toBeNull()
    expect(r!.nodes[r!.nodes.length - 1]).toBe('g3_out')
  })

  it('enters the stadium through gate 3 to reach a seat', () => {
    const seat = seatNodeId('zone_male__business')
    const r = routeFrom(g, nodeVec(NODES.start), seat)!
    expect(r.nodes).toContain('g3')
  })

  it('reroutes from a mid-edge position without going back to the old node first', () => {
    // halfway between R_e30 and R_e0 heading north
    const pos = { x: 116, y: 0, z: 15 }
    const r = routeFrom(g, pos, 'start')!
    expect(r.points[0]).toEqual(pos)
    // the first graph node must be one of the edge ends
    expect(['R_e30', 'R_e0']).toContain(r.nodes[0])
  })

  it('a procession route follows the procession sequence in order, and stays off the stage', () => {
    const r = routeFrom(g, nodeVec(NODES[seatNodeId('zone_male__business')]), 'pexit_out', PROCESSION_SEQUENCE)!
    // the west lane runs at x = −43.5; the stage steps start beyond it
    expect(Math.min(...r.points.map((p) => p.x))).toBeGreaterThanOrEqual(-43.5)
    const idx = PROCESSION_SEQUENCE.map((id) => r.nodes.indexOf(id))
    expect(idx.every((i) => i >= 0)).toBe(true)
    expect([...idx].sort((a, b) => a - b)).toEqual(idx)
  })

  it('reports unreachable goals', () => {
    expect(routeFrom(g, { x: 0, y: 0, z: 0 }, 'no-such-node')).toBeNull()
  })
})

describe('path smoothing', () => {
  it('rounds corners without cutting further than the fillet distance', () => {
    const path = buildPath(
      [
        { x: 0, y: 0, z: 0 },
        { x: 10, y: 0, z: 0 },
        { x: 10, y: 0, z: 10 },
      ],
      () => 2,
    )
    // every sample stays within the corner triangle bounds
    for (let i = 0; i < path.count; i++) {
      const x = path.pts[i * 3]
      const z = path.pts[i * 3 + 2]
      expect(x).toBeGreaterThanOrEqual(-1e-6)
      expect(x).toBeLessThanOrEqual(10 + 1e-6)
      expect(z).toBeGreaterThanOrEqual(-1e-6)
    }
    expect(path.length).toBeLessThan(20)
    expect(path.length).toBeGreaterThan(19)
  })

  it('interpolates ground height (stage steps)', () => {
    const path = buildPath([{ x: -43.5, y: 0, z: 0 }, { x: -45.4, y: 0, z: 0 }, { x: -50.6, y: 1.3, z: 0 }], () => 0.5)
    const s = { x: 0, y: 0, z: 0, tx: 0, tz: 1 }
    sampleAt(path, path.length, s)
    expect(s.y).toBeCloseTo(1.3, 5)
  })
})

describe('motion', () => {
  const straight = buildPath([
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 50 },
  ])
  const fresh = (): MotionState => ({ s: 0, v: 0, yaw: 0, x: 0, y: 0, z: 0 })

  it('arrives exactly at the end without overshoot, at 30, 60 and 144 fps', () => {
    for (const fps of [30, 60, 144]) {
      const st = fresh()
      let arrived = false
      let frames = 0
      while (!arrived && frames < 10000) {
        arrived = stepMotion(st, straight, 1 / fps, DEFAULT_MOTION)
        expect(st.s).toBeLessThanOrEqual(straight.length)
        frames++
      }
      expect(arrived).toBe(true)
      expect(st.z).toBeCloseTo(50, 3)
      expect(st.v).toBe(0)
    }
  })

  it('travel time is frame-rate independent (within 3%)', () => {
    const time = (fps: number) => {
      const st = fresh()
      let t = 0
      while (!stepMotion(st, straight, 1 / fps, DEFAULT_MOTION)) t += 1 / fps
      return t
    }
    const a = time(30)
    const b = time(120)
    expect(Math.abs(a - b) / b).toBeLessThan(0.03)
  })

  it('accelerates smoothly (no instant full speed)', () => {
    const st = fresh()
    stepMotion(st, straight, 1 / 60, DEFAULT_MOTION)
    expect(st.v).toBeLessThan(DEFAULT_MOTION.maxSpeed * 0.1)
  })

  it('clamps huge frame gaps (tab restore) so the walker never jumps', () => {
    const st = fresh()
    stepMotion(st, straight, 5, DEFAULT_MOTION) // a 5-second frame gap
    expect(st.s).toBeLessThan(DEFAULT_MOTION.maxSpeed * DEFAULT_MOTION.maxDt + 1e-6)
  })

  it('slows down when the path reverses direction (reroute behind the walker)', () => {
    const st: MotionState = { s: 0, v: DEFAULT_MOTION.maxSpeed, yaw: 0, x: 0, y: 0, z: 0 } // facing +z at full speed
    const back = buildPath([
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: -30 },
    ])
    let minV = st.v
    let driftWhileFacingAway = 0
    for (let i = 0; i < 60; i++) {
      const before = st.s
      const facingAway = Math.cos(st.yaw - Math.PI) < 0 // heading still points along +z
      stepMotion(st, back, 1 / 60, DEFAULT_MOTION)
      if (facingAway) driftWhileFacingAway += st.s - before
      minV = Math.min(minV, st.v)
    }
    expect(minV).toBeLessThan(2) // it brakes before turning around…
    expect(driftWhileFacingAway).toBeLessThan(1) // …so it barely slides backwards
    expect(st.v).toBeGreaterThan(3) // and then walks off in the new direction
  })
})
