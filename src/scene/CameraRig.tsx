import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MapControls } from '@react-three/drei'
import * as THREE from 'three'
import type { MapControls as MapControlsImpl } from 'three-stdlib'
import { walker } from '../nav/navigator'
import { useStore } from '../state/store'
import { BUILDINGS, MAP_BOUNDS } from '../data/campus'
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

export function CameraRig() {
  const controls = useRef<MapControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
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
  const frame = useRef(() => {})
  frame.current = () => {
    const st = walker.state
    // portrait phones see less of the ground horizontally: start further back
    const aspect = size.width / Math.max(1, size.height)
    const k = aspect < 0.8 ? 1.75 : aspect < 1.1 ? 1.3 : 1
    camera.position.set(st.x + START_OFFSET.x * k, st.y + START_OFFSET.y * k, st.z + START_OFFSET.z * k)
    zoomTo.current = null
    focusTo.current = null
    chaseYaw.current = null
    polar.current = CHASE_POLAR
    side.current = 0
    const c = controls.current
    if (c) {
      c.target.set(st.x, st.y, st.z)
      c.update()
    }
  }
  useEffect(() => frame.current(), [camera])
  useEffect(
    () =>
      useStore.subscribe((s, prev) => {
        const back = s.tab === 'map' && prev.tab !== 'map'
        const dayOver = !s.day && prev.day
        if (!back && !dayOver) return
        if (!s.follow) s.setFollow(true)
        frame.current()
      }),
    [],
  )

  useEffect(() => {
    const c = controls.current
    if (!c) return
    const onStart = () => {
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
