import { sampleAt, type Sample, type WalkPath } from './path'

export interface MotionParams {
  /** cruise speed, m/s */
  maxSpeed: number
  /** m/s² */
  accel: number
  /** m/s² (also used to plan the stopping distance) */
  decel: number
  /** heading smoothing rate (1/s); higher = snappier turns */
  turnRate: number
  /** longest simulated step; larger frame gaps are clamped (tab switches, GC pauses) */
  maxDt: number
}

export const DEFAULT_MOTION: MotionParams = {
  maxSpeed: 24,
  accel: 30,
  decel: 34,
  turnRate: 11,
  maxDt: 1 / 20,
}

export interface MotionState {
  s: number
  v: number
  yaw: number
  x: number
  y: number
  z: number
}

const tmp: Sample = { x: 0, y: 0, z: 0, tx: 0, tz: 1 }
const ahead: Sample = { x: 0, y: 0, z: 0, tx: 0, tz: 1 }

export function wrapAngle(a: number): number {
  a = (a + Math.PI) % (Math.PI * 2)
  if (a < 0) a += Math.PI * 2
  return a - Math.PI
}

export function yawOf(tx: number, tz: number): number {
  // model faces +z at yaw 0; yaw rotates about +y
  return Math.atan2(tx, tz)
}

/**
 * Advances the walker along `path`. Frame-rate independent; never overshoots the end.
 * Returns true on the frame it arrives.
 */
export function stepMotion(st: MotionState, path: WalkPath, rawDt: number, p: MotionParams): boolean {
  const dt = Math.min(Math.max(rawDt, 0), p.maxDt)
  if (dt === 0) return false
  const remaining = path.length - st.s

  // heading error to the path direction slows the walker down on sharp turns / turnarounds
  sampleAt(path, st.s, tmp)
  const err = Math.abs(wrapAngle(yawOf(tmp.tx, tmp.tz) - st.yaw))
  let turnFactor = Math.max(0.12, (1 + Math.cos(err)) / 2) ** 1.5
  if (err > 1.9) turnFactor = 0.06

  // look ahead: slow down before tight corners
  sampleAt(path, st.s + Math.max(3, st.v * 0.6), ahead)
  const bend = Math.abs(wrapAngle(yawOf(ahead.tx, ahead.tz) - yawOf(tmp.tx, tmp.tz)))
  const bendFactor = 1 - Math.min(0.55, bend * 0.45)

  const vStop = Math.sqrt(2 * p.decel * Math.max(0, remaining))
  const target = Math.min(p.maxSpeed * turnFactor * bendFactor, vStop)
  // facing away from the path (a reroute behind the walker): brake hard, then turn
  const brake = err > 1.9 ? 11 : 1.5
  if (st.v < target) st.v = Math.min(target, st.v + p.accel * dt)
  else st.v = Math.max(target, st.v - p.decel * dt * brake)

  // keep creeping forward at the very end so arrival is exact
  const v = remaining > 0.001 && st.v < 0.4 && remaining < 0.6 ? 0.4 : st.v
  st.s = Math.min(path.length, st.s + v * dt)
  sampleAt(path, st.s, tmp)
  st.x = tmp.x
  st.y = tmp.y
  st.z = tmp.z

  // smooth turning towards the travel direction
  const desired = yawOf(tmp.tx, tmp.tz)
  // big heading changes (turnarounds) can't be done at speed: turn slowly while fast, quickly
  // once braked. Normal path following keeps the full rate so the body tracks curves.
  const rate = err > 1.2 ? (p.turnRate * 3) / (3 + st.v * 2) : p.turnRate
  const k = 1 - Math.exp(-rate * dt)
  st.yaw = wrapAngle(st.yaw + wrapAngle(desired - st.yaw) * k)

  if (path.length - st.s <= 0.001) {
    st.s = path.length
    st.v = 0
    return true
  }
  return false
}
