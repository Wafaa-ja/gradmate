import { EDGES, NODES, PROCESSION_SEQUENCE, START_NODE, insideStadium } from '../data/campus'
import { buildGraph, nearestOnGraph, nodeVec, routeFrom, type Graph, type Vec3 } from './graph'
import { buildPath, sampleAt as sample, type WalkPath } from './path'
import { DEFAULT_MOTION, stepMotion, yawOf, type MotionParams, type MotionState } from './motion'
import { resolveDestination, STATIONS } from '../logic/stations'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'

/**
 * Navigator runtime — the single owner of character movement.
 *
 * - Per-frame values (position, speed, heading, path progress) live here in plain mutable
 *   objects, never in React state, and are never written to storage.
 * - It talks to the Zustand store only on discrete events (start, reroute, stop, arrive,
 *   unreachable, stadium entry/exit), so React does not re-render every frame.
 */

export const graph: Graph = buildGraph(NODES, EDGES)

const cornerRadius = (p: Vec3) => (insideStadium(p.x, p.z) ? 2.2 : 7)

type Listener = () => void

class Navigator {
  readonly state: MotionState = { s: 0, v: 0, yaw: Math.PI, x: 0, y: 0, z: 0 }
  path: WalkPath | null = null
  /** increments whenever the active path changes (route line subscribes to this) */
  pathVersion = 0
  goalNode: string | null = null
  stationId: string | null = null
  moving = false
  private stopping = false
  private skipFrames = 0
  private inside = false
  private listeners = new Set<Listener>()
  params: MotionParams = { ...DEFAULT_MOTION }
  private walkParams: MotionParams = { ...DEFAULT_MOTION }

  // ── ceremony-day player (src/logic/dayPlayer.ts) ──
  /** 'bus' while riding: the character model is swapped for the bus */
  mode: 'walk' | 'bus' = 'walk'
  /** seated in the chair */
  seated = false
  /** in the chair row: the figure shrinks to true size and the camera comes in close */
  closeUp = false
  /** the day player keeps the chase camera on between legs */
  hold = false
  /** frozen in place (the day player's pause) */
  paused = false
  /** during the run-through the stadium is shown at true size (the chairs are 1:1) */
  get trueSize() {
    return this.closeUp || (this.hold && this.inside)
  }
  /** called on arrival instead of the station logic (no sheet, no checkpoint toast) */
  private mission: (() => void) | null = null

  init(nodeId: string | null) {
    const id = nodeId && NODES[nodeId] ? nodeId : START_NODE
    const v = nodeVec(NODES[id])
    Object.assign(this.state, { x: v.x, y: v.y, z: v.z, s: 0, v: 0 })
    // face the stadium on a fresh start
    this.state.yaw = Math.atan2(-v.x, -v.z)
    this.inside = insideStadium(v.x, v.z)
    useStore.getState().setInStadium(this.inside)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibility)
    }
  }

  private onVisibility = () => {
    // When the tab is hidden rAF stops; on return the first deltas can be huge. Skip them so
    // the character never jumps forward. (stepMotion also clamps dt as a second guard.)
    if (document.visibilityState === 'visible') this.skipFrames = 2
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit() {
    this.pathVersion++
    this.listeners.forEach((l) => l())
  }

  setSpeed(fast: boolean, reduced: boolean) {
    this.walkParams.maxSpeed = DEFAULT_MOTION.maxSpeed * (reduced ? 2 : fast ? 1.5 : 1)
    this.walkParams.accel = DEFAULT_MOTION.accel * (reduced ? 2 : fast ? 1.3 : 1)
    this.walkParams.decel = DEFAULT_MOTION.decel * (reduced ? 2 : fast ? 1.3 : 1)
    if (this.mode === 'walk' && !this.closeUp) Object.assign(this.params, this.walkParams)
  }

  /** Put the graduate somewhere without walking (start of the ceremony day, or a jump to a step). */
  place(p: Vec3, yaw?: number) {
    this.mission = null
    this.moving = false
    this.stopping = false
    this.path = null
    Object.assign(this.state, { x: p.x, y: p.y, z: p.z, s: 0, v: 0 })
    if (yaw != null) this.state.yaw = yaw
    this.inside = insideStadium(p.x, p.z)
    useStore.getState().setInStadium(this.inside)
    this.emit()
  }

  /**
   * Ceremony day: follow a route to a node (walk) or exact points (walk into the chair row, or
   * ride the bus line). `done` runs on arrival. Returns false when there is no route.
   */
  runTo(node: string, via: string[], done: () => void): boolean {
    const route = routeFrom(graph, this.state, node, via)
    if (!route) return false
    this.startMission(buildPath(route.points, cornerRadius), 'walk', false, done)
    return true
  }

  runPoints(points: Vec3[], mode: 'walk' | 'bus', closeUp: boolean, done: () => void) {
    const pts = [{ x: this.state.x, y: this.state.y, z: this.state.z }, ...points]
    this.startMission(buildPath(pts, mode === 'bus' ? () => 16 : closeUp ? () => 0.15 : cornerRadius), mode, closeUp, done)
  }

  private startMission(path: WalkPath, mode: 'walk' | 'bus', closeUp: boolean, done: () => void) {
    this.mode = mode
    this.closeUp = closeUp
    this.seated = false
    // the bus is three times the walking pace; in the chair row the graduate walks at true size
    const k = mode === 'bus' ? 3 : closeUp ? 0.25 : 1
    this.params.maxSpeed = this.walkParams.maxSpeed * k
    this.params.accel = this.walkParams.accel * (mode === 'bus' ? 1.4 : closeUp ? 0.45 : 1)
    this.params.decel = this.walkParams.decel * (mode === 'bus' ? 1.2 : closeUp ? 0.45 : 1)
    this.params.turnRate = DEFAULT_MOTION.turnRate * (mode === 'bus' ? 0.6 : 1)
    this.path = path
    this.state.s = 0
    this.goalNode = null
    this.stationId = null
    this.mission = done
    this.moving = true
    this.stopping = false
    this.emit()
  }

  /** End the ceremony day: back to normal walking. */
  endMission() {
    this.mission = null
    this.mode = 'walk'
    this.seated = false
    this.closeUp = false
    this.hold = false
    this.paused = false
    Object.assign(this.params, this.walkParams)
    this.params.turnRate = DEFAULT_MOTION.turnRate
    if (this.moving) {
      this.moving = false
      this.path = null
      this.emit()
    }
  }

  /** Select a station as the destination. Returns 'online' when it has no physical place. */
  goTo(stationId: string): 'moving' | 'online' | 'already' | 'unreachable' | 'here' {
    const store = useStore.getState()
    const lang = store.settings.lang
    const resolved = resolveDestination(stationId, store.profile)
    if (!resolved) return 'online'
    const label = resolved.dest.label[lang]
    // repeated taps on the current destination never start a duplicate route
    if (this.moving && !this.stopping && this.goalNode === resolved.node) return 'already'
    const here = Math.hypot(this.state.x - NODES[resolved.node].x, this.state.z - NODES[resolved.node].z) < 0.3
    if (here && !this.moving) {
      this.stationId = stationId
      store.setNav({ destStationId: stationId, destLabel: label, navStatus: 'arrived' })
      store.openSheet(stationId)
      return 'here'
    }
    const via = resolved.procession && !here ? PROCESSION_SEQUENCE : []
    const route = routeFrom(graph, this.state, resolved.node, via)
    if (!route) {
      store.setNav({ destStationId: stationId, destLabel: label, navStatus: 'unreachable' })
      store.announce(t(lang, 'unreachable', { place: label }))
      return 'unreachable'
    }
    this.path = buildPath(route.points, cornerRadius)
    this.state.s = 0 // speed and heading carry over → smooth reroute, no snap
    this.goalNode = resolved.node
    this.stationId = stationId
    this.moving = true
    this.stopping = false
    this.emit()
    store.setNav({ destStationId: stationId, destLabel: label, navStatus: 'moving' })
    store.setFollow(true)
    store.announce(t(lang, 'walkingTo', { place: label }))
    return 'moving'
  }

  /** Stop promptly but smoothly: shorten the path to the current braking distance. */
  stop() {
    if (!this.moving || !this.path) return
    const brake = (this.state.v * this.state.v) / (2 * this.params.decel)
    const pts: Vec3[] = []
    const n = 6
    const s0 = this.state.s
    const s1 = Math.min(this.path.length, s0 + brake)
    const tmp = { x: 0, y: 0, z: 0, tx: 0, tz: 1 }
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n
      // sample the existing path so the stop follows the same curve
      const p = sample(this.path, s, tmp)
      pts.push({ x: p.x, y: p.y, z: p.z })
    }
    this.path = buildPath(pts, () => 0.01)
    this.state.s = 0
    this.stopping = true
    this.goalNode = null
    this.emit()
    const store = useStore.getState()
    store.announce(t(store.settings.lang, 'stopped'))
  }

  /**
   * Skip the rest of the walk: jump to the end of the current path (the destination, or the
   * braking point while stopping) and arrive exactly as a normal walk would — checkpoint,
   * stadium entry/exit toast, arrival sheet.
   */
  skip() {
    if (!this.moving || !this.path) return
    const end = sample(this.path, this.path.length, { x: 0, y: 0, z: 0, tx: 0, tz: 1 })
    this.state.s = this.path.length
    this.state.x = end.x
    this.state.y = end.y
    this.state.z = end.z
    this.state.yaw = yawOf(end.tx, end.tz)
    this.state.v = 0
    this.checkStadium()
    this.finish()
  }

  update(dt: number) {
    if (this.paused) return
    if (this.skipFrames > 0) {
      this.skipFrames--
      return
    }
    if (!this.moving || !this.path) return
    // run-through inside the stadium: true-size graduate, so a calmer pace
    if (this.hold && this.mode === 'walk' && !this.closeUp) {
      const k = this.inside ? 0.5 : 1
      this.params.maxSpeed = this.walkParams.maxSpeed * k
      this.params.accel = this.walkParams.accel * k
      this.params.decel = this.walkParams.decel * k
    }
    const arrived = stepMotion(this.state, this.path, dt, this.params)
    this.checkStadium()
    if (arrived) this.finish()
  }

  private checkStadium() {
    const now = insideStadium(this.state.x, this.state.z)
    if (now === this.inside) return
    this.inside = now
    const store = useStore.getState()
    store.setInStadium(now)
    // entry/exit interactions fire once per crossing, not every frame
    store.toast(t(store.settings.lang, now ? 'enteredStadium' : 'leftStadium'))
  }

  private finish() {
    const store = useStore.getState()
    const lang = store.settings.lang
    if (this.mission) {
      const done = this.mission
      this.mission = null
      this.moving = false
      this.path = null
      if (this.mode === 'bus') this.mode = 'walk'
      this.emit()
      done()
      return
    }
    this.moving = false
    const wasStopping = this.stopping
    this.stopping = false
    // checkpoint: nearest real graph node (always a valid spawn point after refresh)
    const proj = nearestOnGraph(graph, this.state.x, this.state.z)
    const cp = proj.t < 0.5 ? proj.a : proj.b
    store.setCheckpoint(cp)
    if (wasStopping) {
      store.setNav({ navStatus: 'stopped' })
      this.path = null
      this.emit()
      return
    }
    const st = STATIONS.find((s) => s.id === this.stationId)
    const resolved = this.stationId ? resolveDestination(this.stationId, store.profile) : null
    store.setNav({ navStatus: 'arrived' })
    store.announce(t(lang, 'arrived', { place: resolved?.dest.label[lang] ?? st?.title ?? '' }))
    if (resolved?.dest.stopAtEntrance) store.toast(t(lang, 'entranceOnly'))
    if (this.stationId) store.openSheet(this.stationId)
    this.path = null
    this.emit()
  }

  /** Remaining route points from the current position (for drawing the route line). */
  remainingPoints(maxPts = 400): Vec3[] {
    if (!this.path) return []
    const { pts, cum, count } = this.path
    const out: Vec3[] = [{ x: this.state.x, y: this.state.y, z: this.state.z }]
    let i = 0
    while (i < count && cum[i] <= this.state.s) i++
    const step = Math.max(1, Math.ceil((count - i) / maxPts))
    for (; i < count; i += step) out.push({ x: pts[i * 3], y: pts[i * 3 + 1], z: pts[i * 3 + 2] })
    const last = count - 1
    out.push({ x: pts[last * 3], y: pts[last * 3 + 1], z: pts[last * 3 + 2] })
    return out
  }
}

/** The one movement controller for the graduate (named to avoid clashing with window.navigator). */
export const walker = new Navigator()
