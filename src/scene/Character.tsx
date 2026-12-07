import { forwardRef, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { walker } from '../nav/navigator'
import { useStore } from '../state/store'
import { COLLEGES } from '../data/colleges'
import { useReducedMotion } from '../logic/useMotionPref'
import { BRAND, shadowBlob } from './materials'

/**
 * The graduate, built procedurally (no rigged model was supplied, so none is invented).
 * Dress follows the official dress code in stations.json (gown-pickup station):
 *  - male: white thobe, white ghutra with black igal, the university bisht with gold trim,
 *    formal shoes. NO mortarboard (and no red shemagh — not allowed by the dress code).
 *  - female: graduation gown, cap and sash, black hijab fully covering the hair, black shoes.
 * A college-coloured stole marks the college (colours from the procession line-up sheets).
 * Drawn at ×3.4 scale so it stays readable from the elevated campus camera.
 */
export const CHARACTER_SCALE = 3.4
/** world-space ring/shadow sizes grow with the figure */
const K = CHARACTER_SCALE / 2.2

const skin = new THREE.MeshStandardMaterial({ color: '#C8976E', roughness: 0.8 })
const white = new THREE.MeshStandardMaterial({ color: '#F7F5EF', roughness: 0.85 })
const black = new THREE.MeshStandardMaterial({ color: '#16171A', roughness: 0.75 })
const bishtMat = new THREE.MeshStandardMaterial({ color: '#1C1916', roughness: 0.6, side: THREE.DoubleSide })
const gold = new THREE.MeshStandardMaterial({ color: '#C9A24A', roughness: 0.4, metalness: 0.5 })
const shoe = new THREE.MeshStandardMaterial({ color: '#2A211B', roughness: 0.6 })
const gownMat = new THREE.MeshStandardMaterial({ color: '#191B20', roughness: 0.7, side: THREE.DoubleSide })

/**
 * Silhouette drawn ONLY where the graduate is hidden behind something (stands, buildings).
 * Render order: scene (0) → silhouette (100, passes only behind existing depth) → the
 * graduate's own meshes (200), so the figure never tints itself.
 */
const xray = new THREE.MeshBasicMaterial({
  color: '#E4AE45',
  depthWrite: false,
  depthFunc: THREE.GreaterDepth,
})

export function Character() {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const footL = useRef<THREE.Mesh>(null)
  const footR = useRef<THREE.Mesh>(null)
  const robe = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const phase = useRef(0)
  const figure = useRef<THREE.Group>(null)
  const marks = useRef<THREE.Group>(null)
  const bus = useRef<THREE.Group>(null)
  const size = useRef(CHARACTER_SCALE)
  const sit = useRef(0)
  const busColor = useStore((s) => s.day?.lineColor ?? BRAND.green)
  const reduced = useReducedMotion()
  const profile = useStore((s) => s.profile)
  const female = profile?.gender === 'female'
  const collegeColor = profile ? COLLEGES[profile.college].color : BRAND.green
  const stole = useMemo(() => new THREE.MeshStandardMaterial({ color: collegeColor, roughness: 0.6 }), [collegeColor])
  const blob = useMemo(() => shadowBlob(), [])

  useLayoutEffect(() => {
    body.current?.traverse((o) => {
      o.renderOrder = 200
    })
  })

  useFrame((state, delta) => {
    // the ONE movement update per frame (mounted before the camera rig, so the camera follows
    // this frame's position)
    walker.update(delta)
    const st = walker.state
    const g = root.current
    if (!g) return
    g.position.set(st.x, st.y, st.z)
    g.rotation.y = st.yaw

    // ceremony day: the bus replaces the figure while riding; in the chair row the graduate is
    // drawn at true size (chairs are 1:1) and can sit down
    const riding = walker.mode === 'bus'
    if (figure.current) figure.current.visible = !riding
    if (marks.current) marks.current.visible = !riding
    if (bus.current) bus.current.visible = riding
    const k = reduced ? 1 : 1 - Math.exp(-6 * Math.min(delta, 0.1))
    size.current += ((walker.trueSize ? TRUE_SCALE : CHARACTER_SCALE) - size.current) * k
    sit.current += ((walker.seated ? 1 : 0) - sit.current) * k
    figure.current?.scale.setScalar(size.current)
    marks.current?.scale.setScalar(size.current / CHARACTER_SCALE)

    const speed = st.v
    const stride = Math.min(1, speed / 8)
    if (!reduced) phase.current += Math.min(delta, 0.05) * (2.2 + Math.min(speed, 26) * 0.36)
    const p = phase.current
    const swing = Math.sin(p) * 0.55 * stride
    if (armL.current) armL.current.rotation.x = swing
    if (armR.current) armR.current.rotation.x = -swing
    if (footL.current) footL.current.position.z = 0.06 + Math.sin(p) * 0.12 * stride
    if (footR.current) footR.current.position.z = 0.06 - Math.sin(p) * 0.12 * stride
    if (body.current) {
      const breathe = reduced ? 0 : Math.sin(state.clock.elapsedTime * 1.6) * 0.006
      body.current.position.y = Math.abs(Math.cos(p)) * 0.035 * stride + breathe - SIT_DROP * sit.current
      body.current.rotation.x = 0.06 * stride - 0.08 * sit.current // lean into the walk / sit back
    }
    if (robe.current) robe.current.rotation.z = Math.sin(p) * 0.03 * stride
    if (ring.current && !reduced) {
      const k = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.06
      ring.current.scale.set(k, k, k)
    }
  })

  return (
    <group ref={root}>
      <Bus ref={bus} color={busColor} />
      <group ref={marks}>
      {/* contact shadow + position ring (world scale, under the scaled figure) */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={1}>
        <planeGeometry args={[2.6 * K, 2.6 * K]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.08}>
        <ringGeometry args={[1.25 * K, 1.55 * K, 48]} />
        <meshBasicMaterial color={BRAND.yellow} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </mesh>
      </group>

      <group ref={figure} scale={CHARACTER_SCALE}>
        <group ref={body}>
          <mesh ref={footL} material={shoe} position={[0.08, 0.035, 0.06]}>
            <boxGeometry args={[0.09, 0.07, 0.22]} />
          </mesh>
          <mesh ref={footR} material={shoe} position={[-0.08, 0.035, 0.06]}>
            <boxGeometry args={[0.09, 0.07, 0.22]} />
          </mesh>
          {female ? <FemaleDress stole={stole} robe={robe} /> : <MaleDress stole={stole} robe={robe} />}
          {/* arms: sleeves in the outer garment colour, hands in skin */}
          {[armL, armR].map((ref, i) => (
            <group key={i} ref={ref} position={[i === 0 ? 0.25 : -0.25, 1.38, 0]}>
              <mesh material={female ? gownMat : bishtMat} position={[0, -0.27, 0]}>
                <cylinderGeometry args={[0.055, 0.085, 0.56, 8]} />
              </mesh>
              <mesh material={skin} position={[0, -0.6, 0.01]}>
                <sphereGeometry args={[0.045, 10, 8]} />
              </mesh>
            </group>
          ))}
        </group>
        {/* x-ray silhouette: visible only through occluders */}
        <mesh material={xray} position-y={0.95} renderOrder={100}>
          <capsuleGeometry args={[0.26, 1.25, 4, 10]} />
        </mesh>
      </group>
    </group>
  )
}

type RobeRef = React.RefObject<THREE.Group | null>

/** Real size in the chair row: the stadium chairs are modelled 1:1. */
const TRUE_SCALE = 1.12
/** how far the body drops when sitting (figure units ≈ metres at true size) */
const SIT_DROP = 0.4

const busWhite = new THREE.MeshStandardMaterial({ color: '#F4F2EC', roughness: 0.55 })
const busGlass = new THREE.MeshStandardMaterial({ color: '#1C2B33', roughness: 0.15, metalness: 0.3 })
const tyre = new THREE.MeshStandardMaterial({ color: '#1A1A1A', roughness: 0.9 })
const roofGrey = new THREE.MeshStandardMaterial({ color: '#B9BEC0', roughness: 0.7 })

/**
 * The university shuttle bus, in the colour of the graduate's line on the transport map.
 * Drawn ×1.5 (like the figure, enlarged), so it reads from the chase camera. Faces +z (the walk direction).
 */
const Bus = forwardRef<THREE.Group, { color: string }>(function Bus({ color }, ref) {
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.5 }), [color])
  return (
    <group ref={ref} visible={false} scale={1.5}>
      <mesh material={busWhite} position-y={1.75} castShadow>
        <boxGeometry args={[2.5, 2.3, 11]} />
      </mesh>
      {/* line-colour band and skirt */}
      <mesh material={body} position-y={0.95}>
        <boxGeometry args={[2.54, 0.7, 11.04]} />
      </mesh>
      {/* roof air-conditioning units and a line-colour stripe along each side under the windows */}
      {[-2.6, 1.8].map((z) => (
        <mesh key={z} material={roofGrey} position={[0, 3.05, z]}>
          <boxGeometry args={[1.6, 0.32, 2.2]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`s${side}`} material={body} position={[side * 1.27, 2.62, -0.2]}>
          <boxGeometry args={[0.03, 0.16, 10.4]} />
        </mesh>
      ))}
      {/* side windows and the windscreen */}
      {[-1, 1].map((side) => (
        <mesh key={side} material={busGlass} position={[side * 1.26, 2.05, -0.4]}>
          <boxGeometry args={[0.04, 0.9, 9]} />
        </mesh>
      ))}
      <mesh material={busGlass} position={[0, 2.0, 5.51]}>
        <boxGeometry args={[2.2, 1.3, 0.04]} />
      </mesh>
      {/* destination sign */}
      <mesh material={body} position={[0, 2.82, 5.52]}>
        <boxGeometry args={[1.6, 0.26, 0.04]} />
      </mesh>
      {[
        [-1.1, 3.6],
        [1.1, 3.6],
        [-1.1, -3.4],
        [1.1, -3.4],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} material={tyre} position={[x, 0.5, z]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.5, 0.5, 0.4, 14]} />
        </mesh>
      ))}
    </group>
  )
})

function MaleDress({ stole, robe }: { stole: THREE.Material; robe: RobeRef }) {
  return (
    <group>
      {/* thobe */}
      <mesh material={white} position-y={0.78} castShadow>
        <cylinderGeometry args={[0.19, 0.25, 1.42, 14]} />
      </mesh>
      {/* bisht: open-front cloak with gold trim on the opening */}
      <group ref={robe} position-y={0.86}>
        <mesh material={bishtMat} castShadow>
          <cylinderGeometry args={[0.235, 0.33, 1.2, 18, 1, true, Math.PI * 0.18, Math.PI * 1.64]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={gold} position={[s * 0.1, 0.02, 0.255]} rotation-z={s * -0.07}>
            <boxGeometry args={[0.035, 1.18, 0.02]} />
          </mesh>
        ))}
        <mesh material={gold} position={[0, 0.58, 0]}>
          <torusGeometry args={[0.2, 0.018, 6, 20]} />
        </mesh>
      </group>
      {/* college stole over the bisht */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={stole} position={[s * 0.115, 1.12, 0.215]} rotation-z={s * 0.05}>
          <boxGeometry args={[0.07, 0.6, 0.02]} />
        </mesh>
      ))}
      {/* head */}
      <mesh material={skin} position-y={1.63}>
        <sphereGeometry args={[0.11, 16, 12]} />
      </mesh>
      {/* white ghutra: crown + drape down the back and sides, open at the face */}
      <mesh material={white} position-y={1.68}>
        <sphereGeometry args={[0.125, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={white} position-y={1.52}>
        <cylinderGeometry args={[0.13, 0.21, 0.34, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56]} />
      </mesh>
      {/* black igal: double cord */}
      <mesh material={black} position-y={1.725} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.112, 0.017, 6, 22]} />
      </mesh>
      <mesh material={black} position-y={1.755} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.1, 0.014, 6, 22]} />
      </mesh>
    </group>
  )
}

function FemaleDress({ stole, robe }: { stole: THREE.Material; robe: RobeRef }) {
  return (
    <group>
      {/* full-length graduation gown over the abaya */}
      <group ref={robe} position-y={0.8}>
        <mesh material={gownMat} castShadow>
          <cylinderGeometry args={[0.2, 0.32, 1.46, 18]} />
        </mesh>
      </group>
      {/* sash in the college colour: worn over both shoulders, visible from the elevated camera */}
      <mesh material={stole} position-y={1.4} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.2, 0.045, 8, 24]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={stole} position={[s * 0.11, 1.1, 0.215]} rotation-z={s * 0.06}>
          <boxGeometry args={[0.09, 0.62, 0.025]} />
        </mesh>
      ))}
      {/* black hijab fully covering hair and neck; face visible */}
      <mesh material={black} position-y={1.62}>
        <sphereGeometry args={[0.13, 18, 14]} />
      </mesh>
      <mesh material={black} position-y={1.47}>
        <cylinderGeometry args={[0.12, 0.2, 0.2, 16]} />
      </mesh>
      <mesh material={skin} position={[0, 1.61, 0.075]} scale={[0.75, 0.95, 0.6]}>
        <sphereGeometry args={[0.1, 14, 10]} />
      </mesh>
      {/* graduation cap (mortarboard) with a college-colour tassel */}
      <mesh material={black} position-y={1.75}>
        <cylinderGeometry args={[0.12, 0.13, 0.08, 14]} />
      </mesh>
      <mesh material={black} position-y={1.8} rotation-y={Math.PI / 4}>
        <boxGeometry args={[0.36, 0.025, 0.36]} />
      </mesh>
      <mesh material={gold} position={[0, 1.815, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.012, 8]} />
      </mesh>
      <mesh material={gold} position={[0.17, 1.72, 0.05]}>
        <cylinderGeometry args={[0.014, 0.024, 0.18, 6]} />
      </mesh>
    </group>
  )
}
