import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MapControls } from '@react-three/drei'
import * as THREE from 'three'
import type { MapControls as MapControlsImpl } from 'three-stdlib'
import { walker } from '../nav/navigator'
import { useStore } from '../state/store'
import { BUILDINGS, MAP_BOUNDS, NODES } from '../data/campus'
import { DAY_LINES, routeFor } from '../data/ceremonyDay'
import { STATIONS, resolveDestination } from '../logic/stations'
import { cameraBus } from './cameraBus'
import { useReducedMotion } from '../logic/useMotionPref'
import { wrapAngle } from '../nav/motion'

/**
 * The ONE camera controller: an elevated third-person map camera.
 * - drag pans along the ground, pinch / wheel zooms, two-finger twist (or right-drag) rotates
 * - while following, target and camera glide together towards the graduate (gentle follow)
 * - a manual pan of more than a few metres suspends follow; the HUD then shows
 *   "Follow my character". Selecting a destination turns follow back on.
 * - while WALKING and following, it becomes a GPS-style chase camera: it sits behind the
 *   graduate, turns with the walking direction (smoothed so corners feel calm) and looks a
 *   little ahead. Pinch / wheel still sets how close it rides; a pan hands control back.
 * - the target is kept inside the map, and the camera is lifted above building roofs.
 */
const START_OFFSET = new THREE.Vector3(18, 34, 28)
const PAN_BREAKS_FOLLOW = 6 // metres
const MIN_D = 16
const MAX_D = 330
/** chase camera: default distance from the graduate, polar angle from vertical, look-ahead */
const CHASE_D = 30
const CHASE_POLAR = 0.98
const CHASE_LOOK_AHEAD = 5
const CHASE_TARGET_Y = 3.2
/** how quickly the chase camera swings round to the walking direction (1/s) */
const CHASE_TURN = 2.4
/** ceremony day: riding the bus, and in the chair row at true size */
const CHASE_BUS = 46
/** riding the bus, the camera swings off to the door side (right) and lower, so its wrap shows */
const BUS_SIDE_YAW = -0.75
const BUS_POLAR = 1.12
const CHASE_CLOSE = 6.5
const CHASE_STADIUM = 15
/** opening shot: how long it holds (seconds on screen), how steep it looks down, how long the glide in takes */
const OVERVIEW_HOLD = 2
const OVERVIEW_POLAR = 0.6
const OVERVIEW_MIN_D = 90
/** the opening shot may sit higher than the zoom-out limit (the fog starts at 380 m) */
const OVERVIEW_MAX_D = 560
const GLIDE_TIME = 1.4

/**
 * Where the opening shot looks from: high above the graduate's own mission pins and bus line,
 * with the graduate in view. When everything does not fit within MAX_D, the points farthest
 * from the graduate are dropped first (the bus line still runs off towards them).
 */
function overviewPose(aspect: number, fovDeg: number) {
  const st = walker.state
  const profile = useStore.getState().profile
  const pts: { x: number; z: number }[] = []
  if (profile) {
    for (const s of STATIONS) {
      const r = resolveDestination(s.id, profile)
      const n = r && NODES[r.dest.markerNode ?? r.node]
      if (n) pts.push({ x: n.x, z: n.z })
    }
    pts.push(...DAY_LINES[routeFor(profile.gender, profile.resident).line].points)
  }
  pts.sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))
  // same compass bearing as the standard framing, only higher and steeper
  const yaw = Math.atan2(START_OFFSET.x, START_OFFSET.z)
  // screen axes on the ground: forward (away from the camera) and right
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
  const rx = -fz, rz = fx
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  const tanH = tanV * aspect
  const fit = (list: { x: number; z: number }[]) => {
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const p of [st, ...list]) {
      const u = p.x * rx + p.z * rz
      const v = p.x * fx + p.z * fz
      u0 = Math.min(u0, u); u1 = Math.max(u1, u)
      v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2
    // the ground depth is foreshortened by the tilt; the vertical margin leaves room for the HUD bars
    const d = Math.max(((u1 - u0) / 2 / tanH) * 1.2, (((v1 - v0) / 2) * Math.cos(OVERVIEW_POLAR) / tanV) * 1.6)
    return { cx: rx * uc + fx * vc, cz: rz * uc + fz * vc, d }
  }
  let f = fit(pts)
  for (let n = pts.length; n > 0 && f.d > OVERVIEW_MAX_D; n--) f = fit(pts.slice(0, n - 1))
  const d = THREE.MathUtils.clamp(f.d, OVERVIEW_MIN_D, OVERVIEW_MAX_D)
  const back = Math.sin(OVERVIEW_POLAR) * d
  return {
    target: new THREE.Vector3(f.cx, 0, f.cz),
    position: new THREE.Vector3(f.cx - fx * back, Math.cos(OVERVIEW_POLAR) * d, f.cz - fz * back),
  }
}

export function CameraRig() {
  const controls = useRef<MapControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const getSize = useThree((s) => s.get)
  const reduced = useReducedMotion()
  const interacting = useRef(false)
  const panStart = useRef(new THREE.Vector3())
  const zoomTo = useRef<number | null>(null)
  const focusTo = useRef<THREE.Vector3 | null>(null)
  const chaseDist = useRef(CHASE_D)
  const chaseYaw = useRef<number | null>(null) // null = not chasing
  const polar = useRef(CHASE_POLAR)
  const side = useRef(0)
  const navStatus = useStore((s) => s.navStatus)

  // every new walk starts at the standard chase distance (a pinch during the walk then sticks)
  useEffect(() => {
    if (navStatus === 'moving') chaseDist.current = CHASE_D
  }, [navStatus])

  // the standard framing on the graduate: at the start, on coming back to the map from another tab,
  // and when the ceremony-day run-through ends (it leaves the camera in a close-up)
  const standardPose = () => {
    const st = walker.state
    // portrait phones see less of the ground horizontally: start further back
    const { width, height } = getSize().size
    const aspect = width / Math.max(1, height)
    const k = aspect < 0.8 ? 1.75 : aspect < 1.1 ? 1.3 : 1
    return {
      position: new THREE.Vector3(st.x + START_OFFSET.x * k, st.y + START_OFFSET.y * k, st.z + START_OFFSET.z * k),
      target: new THREE.Vector3(st.x, st.y, st.z),
    }
  }

  // the opening shot: held high over the pins and the route, then a glide down to the standard framing
  const overview = useRef<{ t: number } | null>(null)
  const glide = useRef<{ t: number; fromP: THREE.Vector3; fromT: THREE.Vector3; toP: THREE.Vector3; toT: THREE.Vector3 } | null>(null)
  const endOpening = () => {
    overview.current = null
    glide.current = null
    if (controls.current) {
      controls.current.enabled = true
      controls.current.maxDistance = MAX_D
    }
  }
  const startGlide = () => {
    const c = controls.current
    if (!c || glide.current) return
    overview.current = null
    interacting.current = false
    c.enabled = false // the glide is short; a drag during it would fight the camera
    const to = standardPose()
    glide.current = { t: 0, fromP: camera.position.clone(), fromT: c.target.clone(), toP: to.position, toT: to.target }
  }

  const frame = useRef(() => {})
  frame.current = () => {
    endOpening()
    const pose = standardPose()
    camera.position.copy(pose.position)
    zoomTo.current = null
    focusTo.current = null
    chaseYaw.current = null
    polar.current = CHASE_POLAR
    side.current = 0
    const c = controls.current
    if (c) {
      c.target.copy(pose.target)
      c.update()
    }
  }
  // the first time the map is actually on screen it opens on the overview shot (the app may start
  // on another tab with the scene built behind it; the hold only counts frames that are drawn)
  const overviewSeen = useRef(false)
  const showOverview = useRef(() => {})
  showOverview.current = () => {
    frame.current()
    const { width, height } = getSize().size
    const pose = overviewPose(width / Math.max(1, height), (camera as THREE.PerspectiveCamera).fov ?? 40)
    camera.position.copy(pose.position)
    const c = controls.current
    if (c) {
      c.maxDistance = OVERVIEW_MAX_D
      c.target.copy(pose.target)
      c.update()
    }
    overview.current = { t: 0 }
  }
  useEffect(() => showOverview.current(), [camera])
  useEffect(
    () =>
      useStore.subscribe((s, prev) => {
        const back = s.tab === 'map' && prev.tab !== 'map'
        const dayOver = !s.day && prev.day
        if (!back && !dayOver) return
        if (!s.follow) s.setFollow(true)
        if (back && !overviewSeen.current) showOverview.current()
        else frame.current()
      }),
    [],
  )

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const onStart = () => {
      // a touch during the opening shot starts the glide down to the graduate at once
      if (overview.current) {
        startGlide()
        return
      }
      if (glide.current) return
      interacting.current = true
      zoomTo.current = null
      focusTo.current = null
      panStart.current.copy(c.target)
    }
    const onChange = () => {
      if (!interacting.current) return
      if (chaseYaw.current != null) chaseDist.current = THREE.MathUtils.clamp(c.object.position.distanceTo(c.target), MIN_D, 90)
      if (useStore.getState().follow && c.target.distanceTo(panStart.current) > PAN_BREAKS_FOLLOW) {
        useStore.getState().setFollow(false)
      }
    }
    const onEnd = () => {
      interacting.current = false
    }
    c.addEventListener('start', onStart)
    c.addEventListener('change', onChange)
    c.addEventListener('end', onEnd)
    return () => {
      c.removeEventListener('start', onStart)
      c.removeEventListener('change', onChange)
      c.removeEventListener('end', onEnd)
    }
  }, [])

  useEffect(
    () =>
      cameraBus.on((cmd) => {
        const c = controls.current
        if (!c) return
        if (overview.current || glide.current) {
          // "follow my character" during the opening shot is the glide itself
          if (cmd.type === 'recenter') {
            startGlide()
            return
          }
          endOpening()
        }
        const d = camera.position.distanceTo(c.target)
        if (cmd.type === 'zoom') {
          if (chaseYaw.current != null) chaseDist.current = THREE.MathUtils.clamp(chaseDist.current * cmd.factor, MIN_D, 90)
          else zoomTo.current = THREE.MathUtils.clamp((zoomTo.current ?? d) * cmd.factor, MIN_D, MAX_D)
        }
        if (cmd.type === 'recenter') {
          focusTo.current = null
          useStore.getState().setFollow(true)
        }
        if (cmd.type === 'focus') {
          useStore.getState().setFollow(false)
          focusTo.current = new THREE.Vector3(cmd.x, 0, cmd.z)
          if(cmd.distance) zoomTo.current = THREE.MathUtils.clamp(cmd.distance, MIN_D, MAX_D)
        }
      }),
    [camera],
  )

  const delta = new THREE.Vector3()
  const dir = new THREE.Vector3()
  // the ceremony-day panel covers the bottom of the screen: shift the picture up so the graduate
  // stays in the middle of what is still visible (checked a few times a second, not every frame)
  const shift = useRef({ frame: 0, y: 0 })
  const persp = camera as THREE.PerspectiveCamera
  useFrame((_, rawDt) => {
    const c = controls.current
    if (!c) return
    if (shift.current.frame++ % 15 === 0) {
      const panel = useStore.getState().day ? document.querySelector('.hud-bottom--day') : null
      const y = panel ? Math.max(0, panel.getBoundingClientRect().height / 2 - 40) : 0
      if (Math.abs(y - shift.current.y) > 2 || (y && persp.view?.fullHeight !== size.height)) {
        shift.current.y = y
        if (y) persp.setViewOffset(size.width, size.height, 0, y, size.width, size.height)
        else persp.clearViewOffset()
      }
    }
    const dt = Math.min(rawDt, 0.1)
    const ease = (rate: number) => (reduced ? 1 : 1 - Math.exp(-rate * dt))
    const st = walker.state
    const store = useStore.getState()

    // opening shot: hold over the pins (only while the map is on screen), then glide to the graduate
    if (overview.current || glide.current) {
      if (store.navStatus === 'moving' || walker.hold) {
        endOpening() // a walk started from a pin: the chase camera takes over
      } else {
        // reduced motion holds the overview until the first touch, then cuts straight in
        // only counts while the map tab is showing (other tabs cover the canvas but may still draw it)
        if (overview.current && store.tab === 'map') {
          overviewSeen.current = true
          if (!reduced && (overview.current.t += dt) >= OVERVIEW_HOLD) startGlide()
        }
        const g = glide.current
        if (g) {
          g.t += dt
          const k = reduced ? 1 : THREE.MathUtils.smoothstep(g.t / GLIDE_TIME, 0, 1)
          camera.position.lerpVectors(g.fromP, g.toP, k)
          c.target.lerpVectors(g.fromT, g.toT, k)
          if (k >= 1) {
            endOpening()
            if (!store.follow) store.setFollow(true)
          }
        }
        return
      }
    }

    // GPS-style chase while walking (reduced motion keeps the fixed-direction follow instead)
    // (the ceremony-day player holds the chase between legs: seated, on stage, gathering)
    const chasing = store.follow && (store.navStatus === 'moving' || walker.hold) && !interacting.current && !reduced
    // the bus rides further back; in the chair row the camera comes in close at true size
    const close = walker.closeUp
    c.minDistance = walker.trueSize ? 3 : MIN_D
    c.maxPolarAngle = walker.trueSize ? 1.25 : 1.05
    if (chasing) {
      if (chaseYaw.current == null) {
        // start from the camera's current bearing so the swing behind the graduate is smooth
        chaseYaw.current = Math.atan2(c.target.x - camera.position.x, c.target.z - camera.position.z)
        chaseDist.current = THREE.MathUtils.clamp(camera.position.distanceTo(c.target), MIN_D, CHASE_D * 1.6)
        zoomTo.current = null
        focusTo.current = null
      }
      chaseYaw.current = wrapAngle(chaseYaw.current + wrapAngle(st.yaw - chaseYaw.current) * ease(CHASE_TURN))
      const fx = Math.sin(chaseYaw.current)
      const fz = Math.cos(chaseYaw.current)
      // ease the distance back to the chosen chase distance
      const cur = camera.position.distanceTo(c.target)
      const small = walker.trueSize
      const want = walker.mode === 'bus' ? CHASE_BUS : close ? CHASE_CLOSE : small ? CHASE_STADIUM : chaseDist.current
      const dist = cur + (want - cur) * ease(2.5)
      // in the chair row the camera looks at the graduate (not ahead), so they sit mid-screen
      const ahead = close ? -0.6 : small ? 1.5 : CHASE_LOOK_AHEAD
      const ty = close ? 0.8 : small ? 1.4 : CHASE_TARGET_Y
      // in the chair row the camera drops lower, looking across the field to the stage
      const bus = walker.mode === 'bus'
      polar.current += ((bus ? BUS_POLAR : close ? 1.08 : small ? 1.06 : CHASE_POLAR) - polar.current) * ease(2.5)
      side.current += ((bus ? BUS_SIDE_YAW : 0) - side.current) * ease(1.5)
      c.target.set(st.x + fx * ahead, st.y + ty, st.z + fz * ahead)
      const back = Math.sin(polar.current) * dist
      const bx = Math.sin(chaseYaw.current + side.current)
      const bz = Math.cos(chaseYaw.current + side.current)
      camera.position.set(c.target.x - bx * back, c.target.y + Math.cos(polar.current) * dist, c.target.z - bz * back)
      liftAboveRoofs(small ? 2.2 : 8)
      return
    }
    chaseYaw.current = null

    // gentle follow (or glide to a focus point)
    delta.set(0, 0, 0)
    if (!interacting.current) {
      if (useStore.getState().follow) {
        delta.set(st.x - c.target.x, st.y - c.target.y, st.z - c.target.z).multiplyScalar(ease(3.2))
      } else if (focusTo.current) {
        delta.subVectors(focusTo.current, c.target).multiplyScalar(ease(3))
        if (delta.lengthSq() < 0.0004) focusTo.current = null
      }
    }

    // keep the target on the map
    const tx = THREE.MathUtils.clamp(c.target.x + delta.x, MAP_BOUNDS.minX, MAP_BOUNDS.maxX)
    const tz = THREE.MathUtils.clamp(c.target.z + delta.z, MAP_BOUNDS.minZ, MAP_BOUNDS.maxZ)
    delta.x = tx - c.target.x
    delta.z = tz - c.target.z
    c.target.add(delta)
    camera.position.add(delta)

    // animated zoom from the HUD buttons
    if (zoomTo.current != null) {
      dir.subVectors(camera.position, c.target)
      const d = dir.length()
      const nd = d + (zoomTo.current - d) * ease(8)
      camera.position.copy(c.target).addScaledVector(dir.normalize(), nd)
      if (Math.abs(nd - zoomTo.current) < 0.05) zoomTo.current = null
    }

    liftAboveRoofs()
  })

  /** never sink into a roof or the ground */
  function liftAboveRoofs(minY = 8) {
    for (const b of BUILDINGS) {
      if (Math.abs(camera.position.x - b.x) < b.w / 2 + 6 && Math.abs(camera.position.z - b.z) < b.d / 2 + 6) {
        camera.position.y = Math.max(camera.position.y, b.h + 10)
      }
    }
    camera.position.y = Math.max(camera.position.y, minY)
  }

  return (
    <MapControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      screenSpacePanning={false}
      minDistance={MIN_D}
      maxDistance={MAX_D}
      minPolarAngle={0.2}
      maxPolarAngle={1.05}
      zoomSpeed={0.9}
      panSpeed={1}
      rotateSpeed={0.5}
    />
  )
}
