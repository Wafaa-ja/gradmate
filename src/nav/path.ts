import type { Vec3 } from './graph'

/**
 * A walkable polyline with rounded corners, sampled densely and parameterised by arc length.
 * Corners are rounded with a quadratic curve whose control point is the corner itself, so the
 * curve stays inside the corner's triangle and never cuts further than the fillet distance.
 */
export interface WalkPath {
  /** xyz triples */
  pts: Float32Array
  /** cumulative arc length at each sample */
  cum: Float32Array
  length: number
  count: number
}

export interface Sample {
  x: number
  y: number
  z: number
  /** unit tangent (planar) */
  tx: number
  tz: number
}

/** radius(cornerPoint) lets the caller use tight corners in aisles and wide ones on roads. */
export function buildPath(input: Vec3[], radius: (p: Vec3) => number = () => 3): WalkPath {
  // drop near-duplicates (zero-length links, start point equal to first node, …)
  const P: Vec3[] = []
  for (const p of input) {
    const q = P[P.length - 1]
    if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.05 || Math.abs(p.y - q.y) > 0.05) P.push(p)
  }
  const out: number[] = []
  const push = (x: number, y: number, z: number) => out.push(x, y, z)
  if (P.length === 0) return finalize([0, 0, 0])
  push(P[0].x, P[0].y, P[0].z)
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1]
    const c = P[i]
    const b = P[i + 1]
    const l1 = Math.hypot(c.x - a.x, c.z - a.z)
    const l2 = Math.hypot(b.x - c.x, b.z - c.z)
    const u1x = (c.x - a.x) / (l1 || 1)
    const u1z = (c.z - a.z) / (l1 || 1)
    const u2x = (b.x - c.x) / (l2 || 1)
    const u2z = (b.z - c.z) / (l2 || 1)
    const cos = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z))
    const turn = Math.acos(cos) // 0 = straight
    if (turn < 0.02 || l1 < 1e-3 || l2 < 1e-3) {
      push(c.x, c.y, c.z)
      continue
    }
    const r = radius(c)
    // distance from the corner to the tangent points
    const d = Math.min(r * Math.tan(Math.min(turn, 2.6) / 2), l1 * 0.45, l2 * 0.45)
    const sx = c.x - u1x * d
    const sz = c.z - u1z * d
    const sy = c.y + (a.y - c.y) * (d / l1)
    const ex = c.x + u2x * d
    const ez = c.z + u2z * d
    const ey = c.y + (b.y - c.y) * (d / l2)
    const n = Math.max(4, Math.ceil(turn * 8))
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const m0 = (1 - t) * (1 - t)
      const m1 = 2 * (1 - t) * t
      const m2 = t * t
      push(m0 * sx + m1 * c.x + m2 * ex, m0 * sy + m1 * c.y + m2 * ey, m0 * sz + m1 * c.z + m2 * ez)
    }
  }
  if (P.length > 1) {
    const l = P[P.length - 1]
    push(l.x, l.y, l.z)
  }
  return finalize(out)
}

function finalize(arr: number[]): WalkPath {
  const count = arr.length / 3
  const pts = new Float32Array(arr)
  const cum = new Float32Array(count)
  for (let i = 1; i < count; i++) {
    const dx = pts[i * 3] - pts[(i - 1) * 3]
    const dz = pts[i * 3 + 2] - pts[(i - 1) * 3 + 2]
    cum[i] = cum[i - 1] + Math.hypot(dx, dz)
  }
  return { pts, cum, length: count ? cum[count - 1] : 0, count }
}

/** Position and planar tangent at arc length s. Writes into `out` (no allocation). */
export function sampleAt(path: WalkPath, s: number, out: Sample): Sample {
  const { pts, cum, count } = path
  if (count === 1) {
    out.x = pts[0]
    out.y = pts[1]
    out.z = pts[2]
    return out
  }
  const ss = Math.max(0, Math.min(path.length, s))
  // binary search for the segment
  let lo = 0
  let hi = count - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= ss) lo = mid
    else hi = mid
  }
  const segLen = cum[hi] - cum[lo]
  const t = segLen > 1e-6 ? (ss - cum[lo]) / segLen : 0
  const ax = pts[lo * 3]
  const ay = pts[lo * 3 + 1]
  const az = pts[lo * 3 + 2]
  const bx = pts[hi * 3]
  const by = pts[hi * 3 + 1]
  const bz = pts[hi * 3 + 2]
  out.x = ax + (bx - ax) * t
  out.y = ay + (by - ay) * t
  out.z = az + (bz - az) * t
  const L = Math.hypot(bx - ax, bz - az)
  if (L > 1e-6) {
    out.tx = (bx - ax) / L
    out.tz = (bz - az) / L
  }
  return out
}
