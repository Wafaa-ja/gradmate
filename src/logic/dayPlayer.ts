import { walker } from '../nav/navigator'
import { NODES } from '../data/campus'
import { DAY_LINES, DAY_PLACES } from '../data/ceremonyDay'
import { useStore } from '../state/store'
import { profileZone, findSeat, type Seat, type SeatingData } from '../stadium/model'
import { useStadiumView } from '../stadium/state'
import { seatNodeId } from '../data/campus'
import { glbZoneNode } from '../data/colleges'
import { dayPlan, linePoints, type Chair, type DayPlan, type Leg, type Vec } from './dayPlan'
import { graduateOf } from './stations'
import { reducedMotionNow } from './useMotionPref'

/**
 * "Live my ceremony day": plays the graduate's day on the 3D map, step by step, with the chase
 * camera following — picked up at the housing / parking stop, the bus to Building 60, in through
 * the male or female graduates gate, "Find my seat" (the graduate chooses the chair and is shown
 * sitting in it), the procession around the field, and out through the same gate. Steps can be
 * paused, skipped or jumped to; every step is also shown as text (DayPanel), so nothing depends
 * on watching the animation.
 */
class DayPlayer {
  plan: DayPlan | null = null
  private token = 0
  private before: { p: Vec; yaw: number } | null = null

  get active() {
    return this.plan !== null
  }

  async start(fromStep = 0) {
    const store = useStore.getState()
    const profile = store.profile
    if (!profile || store.webglFailed) return
    if (!this.active) this.before = { p: { ...walker.state }, yaw: walker.state.yaw }
    const chair = this.plan?.chair ?? (await loadChair())
    this.plan = dayPlan(profile, chair)
    const line = DAY_LINES[this.plan.route.line]
    store.setTab('map')
    store.openSheet(null)
    store.setListOpen(false)
    store.setFollow(true)
    store.setDay({ step: fromStep, playing: true, lineId: line.id, lineColor: line.color, finished: false })
    walker.hold = true
    this.jump(fromStep)
  }

  /** Put the graduate where step i begins (seated if they are in the chair) and play from there. */
  jump(i: number) {
    if (!this.plan) return
    const steps = this.plan.steps
    const idx = Math.max(0, Math.min(steps.length - 1, i))
    const token = ++this.token
    let p = nodePos(this.plan.startNode)
    let seated = false
    for (const s of steps.slice(0, idx)) {
      for (const leg of s.legs) {
        p = endOf(leg, p, this.plan)
        if (leg.kind === 'wait') seated = leg.pose === 'sit'
        else seated = leg.kind === 'seat' && !!this.plan.chair
      }
    }
    walker.place(p, seated ? -Math.PI / 2 : undefined)
    walker.seated = seated
    walker.closeUp = seated
    walker.mode = 'walk'
    walker.paused = false
    const day = useStore.getState().day
    if (day) useStore.getState().setDay({ ...day, step: idx, playing: true, finished: false })
    this.runStep(idx, token)
  }

  next() {
    const day = useStore.getState().day
    if (day) this.jump(day.step + 1)
  }

  prev() {
    const day = useStore.getState().day
    if (day) this.jump(day.step - 1)
  }

  togglePause() {
    const store = useStore.getState()
    const day = store.day
    if (!day) return
    if (day.finished) {
      this.jump(0)
      return
    }
    walker.paused = day.playing
    store.setDay({ ...day, playing: !day.playing })
  }

  /** End the run-through and put the graduate back where they were before it started. */
  stop() {
    if (!this.plan) return
    this.token++
    this.plan = null
    walker.endMission()
    if (this.before) walker.place(this.before.p, this.before.yaw)
    this.before = null
    const store = useStore.getState()
    store.setDay(null)
    store.setNav({ navStatus: 'idle', destStationId: null, destLabel: null })
  }

  private runStep(i: number, token: number) {
    const plan = this.plan
    if (!plan || token !== this.token) return
    const store = useStore.getState()
    const step = plan.steps[i]
    const lang = store.settings.lang
    store.setNav({ destStationId: null, destLabel: step.place[lang] })
    const legs = [...step.legs]
    const nextLeg = () => {
      if (token !== this.token) return
      const leg = legs.shift()
      if (leg) {
        this.runLeg(leg, token, nextLeg)
        return
      }
      // step done: pause briefly, then the next one (the last step ends the day)
      const s = useStore.getState()
      if (i >= plan.steps.length - 1) {
        s.setNav({ navStatus: 'arrived' })
        if (!reducedMotionNow()) useStore.setState({ celebrate: s.celebrate + 1 })
        if (s.day) s.setDay({ ...s.day, playing: false, finished: true })
        return
      }
      this.wait(reducedMotionNow() ? 250 : 700, token, () => {
        const d = useStore.getState().day
        if (d) useStore.getState().setDay({ ...d, step: i + 1 })
        this.runStep(i + 1, token)
      })
    }
    nextLeg()
  }

  private runLeg(leg: Leg, token: number, done: () => void) {
    const store = useStore.getState()
    if (leg.kind === 'seat') {
      this.pickSeat(leg.chair, token, done)
      return
    }
    if (leg.kind === 'wait') {
      store.setNav({ navStatus: 'arrived' })
      walker.closeUp = leg.closeUp
      walker.seated = leg.pose === 'sit'
      if (leg.faceStage) walker.state.yaw = -Math.PI / 2
      this.wait(reducedMotionNow() ? leg.ms * 0.5 : leg.ms, token, done)
      return
    }
    walker.seated = false
    store.setNav({ navStatus: 'moving' })
    if (leg.kind === 'walk') {
      walker.closeUp = false
      if (!walker.runTo(leg.to, leg.via ?? [], done)) done()
    } else if (leg.kind === 'path') {
      walker.runPoints(leg.points, 'walk', leg.closeUp, done)
    } else {
      walker.runPoints(linePoints(leg.line).slice(1), 'bus', false, done)
    }
  }

  /**
   * "Find my seat": open the seat explorer in pick mode on the graduate's section. When it closes,
   * sit in the confirmed chair (or the suggested one if they closed without choosing).
   */
  private pickSeat(fallback: Chair | null, token: number, done: () => void) {
    const profile = useStore.getState().profile
    if (!profile) return
    useStore.getState().setNav({ navStatus: 'arrived' })
    walker.paused = true
    const view = useStadiumView.getState()
    view.showPick(profileZone(profile))
    const unsub = useStadiumView.subscribe((s, prev) => {
      if (!prev.open || s.open) return
      unsub()
      walker.paused = false
      if (token !== this.token || !this.plan) return
      const chair = s.picked ? seatToChair(s.picked) : fallback
      this.plan = dayPlan(profile, chair)
      if (chair) {
        walker.place(chairPos(chair), -Math.PI / 2)
        walker.seated = true
        walker.closeUp = true
      }
      done()
    })
  }

  /** A wait that freezes while paused. */
  private wait(ms: number, token: number, done: () => void) {
    let left = ms
    const tick = () => {
      if (token !== this.token) return
      if (useStore.getState().day?.playing) left -= 100
      if (left <= 0) done()
      else setTimeout(tick, 100)
    }
    setTimeout(tick, 100)
  }
}

function nodePos(id: string): Vec {
  const n = NODES[id] ?? DAY_PLACES[id]
  return { x: n.x, y: (n as { y?: number }).y ?? 0, z: n.z }
}

function endOf(leg: Leg, from: Vec, plan: DayPlan): Vec {
  if (leg.kind === 'walk') return nodePos(leg.to)
  if (leg.kind === 'seat') return plan.chair ? chairPos(plan.chair) : from
  if (leg.kind === 'path') return leg.points[leg.points.length - 1]
  if (leg.kind === 'bus') {
    const pts = linePoints(leg.line)
    return pts[pts.length - 1]
  }
  return from
}

/** A chair on the floor of the graduate's section (the section's aisle height). */
function chairPos(chair: Chair): Vec {
  const profile = useStore.getState().profile!
  const zone = glbZoneNode(profile.college, profile.gender, profile.degree)
  return { x: chair.x, y: NODES[seatNodeId(zone)]?.y ?? 0, z: chair.z }
}

const seatToChair = (s: Seat): Chair => ({ x: s.x, z: s.z, row: s.row ?? undefined, number: s.number ?? undefined })

/** The suggested chair: the graduate's record seat from the seating file, else the first in the section. */
let seating: Promise<SeatingData | null> | null = null
async function loadChair(): Promise<Chair | null> {
  const profile = useStore.getState().profile
  if (!profile) return null
  seating ??= fetch('/models/stadium-v04/seats.json')
    .then((r) => (r.ok ? (r.json() as Promise<SeatingData>) : null))
    .catch(() => null)
  const data = await seating
  if (!data) return null
  const zone = profileZone(profile)
  const grad = graduateOf(profile)
  const exact = grad ? findSeat(data, zone, grad.seat_row, grad.seat_number) : null
  const seat = exact ?? data.chairs.find((c) => c.zone === zone) ?? null
  return seat ? seatToChair(seat) : null
}

export const dayPlayer = new DayPlayer()
