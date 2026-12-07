import type { Edge, NavNode } from '../data/campus'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface Graph {
  nodes: Record<string, NavNode>
  adj: Map<string, string[]>
  edges: [string, string][]
}

export function buildGraph(nodes: Record<string, NavNode>, edges: Edge[]): Graph {
  const adj = new Map<string, string[]>()
  const valid: [string, string][] = []
  for (const [a, b, kind] of edges) {
    if (!nodes[a] || !nodes[b]) throw new Error(`Edge references unknown node: ${a} — ${b}`)
    valid.push([a, b])
    if (!adj.has(a)) adj.set(a, [])
    if (!adj.has(b)) adj.set(b, [])
    adj.get(a)!.push(b)
    if (kind !== 'oneway') adj.get(b)!.push(a)
  }
  return { nodes, adj, edges: valid }
}

export const nodeVec = (n: NavNode): Vec3 => ({ x: n.x, y: n.y ?? 0, z: n.z })

const d2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz)

/** A* on planar distance. Returns node ids from start to goal, or null when unreachable. */
export function aStar(g: Graph, start: string, goal: string): string[] | null {
  if (!g.nodes[start] || !g.nodes[goal]) return null
  if (start === goal) return [start]
  const G = g.nodes[goal]
  const h = (id: string) => d2(g.nodes[id].x, g.nodes[id].z, G.x, G.z)
  const open = new Set<string>([start])
  const came = new Map<string, string>()
  const gs = new Map<string, number>([[start, 0]])
  const fs = new Map<string, number>([[start, h(start)]])
  while (open.size) {
    let cur = ''
    let best = Infinity
    for (const id of open) {
      const f = fs.get(id) ?? Infinity
      if (f < best) {
        best = f
        cur = id
      }
    }
    if (cur === goal) {
      const path = [cur]
      while (came.has(cur)) {
        cur = came.get(cur)!
        path.unshift(cur)
      }
      return path
    }
    open.delete(cur)
    const C = g.nodes[cur]
    for (const nb of g.adj.get(cur) ?? []) {
      const N = g.nodes[nb]
      const t = (gs.get(cur) ?? Infinity) + d2(C.x, C.z, N.x, N.z)
      if (t < (gs.get(nb) ?? Infinity)) {
        came.set(nb, cur)
        gs.set(nb, t)
        fs.set(nb, t + h(nb))
        open.add(nb)
      }
    }
  }
  return null
}

export function pathLength(g: Graph, ids: string[]): number {
  let L = 0
  for (let i = 1; i < ids.length; i++) {
    const a = g.nodes[ids[i - 1]]
    const b = g.nodes[ids[i]]
    L += d2(a.x, a.z, b.x, b.z)
  }
  return L
}

export interface Projection {
  a: string
  b: string
  /** 0..1 along a→b */
  t: number
  x: number
  y: number
  z: number
  dist: number
}

/** Nearest point on any edge of the network. */
export function nearestOnGraph(g: Graph, x: number, z: number): Projection {
  let best: Projection | null = null
  for (const [ai, bi] of g.edges) {
    const A = g.nodes[ai]
    const B = g.nodes[bi]
    const vx = B.x - A.x
    const vz = B.z - A.z
    const L2 = vx * vx + vz * vz
    const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - A.x) * vx + (z - A.z) * vz) / L2))
    const px = A.x + vx * t
    const pz = A.z + vz * t
    const dist = d2(x, z, px, pz)
    if (!best || dist < best.dist) {
      const py = (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t
      best = { a: ai, b: bi, t, x: px, y: py, z: pz, dist }
    }
  }
  if (!best) throw new Error('Empty navigation graph')
  return best
}

export interface PlannedRoute {
  points: Vec3[]
  /** node ids after the start point */
  nodes: string[]
}

/**
 * Plans a route from an arbitrary current position (e.g. mid-walk) to a goal node.
 * The character is projected onto the nearest edge, and the route leaves through whichever
 * end of that edge is shorter overall — so a reroute continues from where the character is,
 * never snapping back to the previous station.
 */
export function routeFrom(g: Graph, pos: Vec3, goal: string, via: string[] = []): PlannedRoute | null {
  if (!g.nodes[goal]) return null
  const p = nearestOnGraph(g, pos.x, pos.z)
  const A = g.nodes[p.a]
  const B = g.nodes[p.b]
  const firstTarget = via.length ? via[0] : goal
  const candidates: { ids: string[]; cost: number }[] = []
  for (const [end, endNode] of [
    [p.a, A],
    [p.b, B],
  ] as const) {
    const ids = aStar(g, end, firstTarget)
    if (!ids) continue
    candidates.push({ ids, cost: d2(p.x, p.z, endNode.x, endNode.z) + pathLength(g, ids) })
  }
  if (!candidates.length) return null
  candidates.sort((m, n) => m.cost - n.cost)
  const ids = [...candidates[0].ids]
  // scripted tail (e.g. the procession): append the sequence, then any remaining leg to the goal
  if (via.length) {
    for (let i = 1; i < via.length; i++) ids.push(via[i])
    if (ids[ids.length - 1] !== goal) {
      const tail = aStar(g, ids[ids.length - 1], goal)
      if (!tail) return null
      ids.push(...tail.slice(1))
    }
  }
  const points: Vec3[] = [{ x: pos.x, y: pos.y, z: pos.z }]
  if (Math.hypot(pos.x - p.x, pos.z - p.z) > 0.05) points.push({ x: p.x, y: p.y, z: p.z })
  for (const id of ids) points.push(nodeVec(g.nodes[id]))
  return { points, nodes: ids }
}
