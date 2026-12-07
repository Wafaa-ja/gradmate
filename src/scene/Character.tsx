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

const busWhite = new THREE.MeshStandardMaterial({ color: '#F4F4F1', roughness: 0.45 })
const busGlass = new THREE.MeshStandardMaterial({ color: '#16222A', roughness: 0.12, metalness: 0.45 })
const tyre = new THREE.MeshStandardMaterial({ color: '#1A1A1A', roughness: 0.9 })
const roofGrey = new THREE.MeshStandardMaterial({ color: '#C9CDCF', roughness: 0.6 })
const arch = new THREE.MeshStandardMaterial({ color: '#202426', roughness: 0.8, side: THREE.DoubleSide })
const hub = new THREE.MeshStandardMaterial({ color: '#C8CCCE', roughness: 0.35, metalness: 0.6 })
const lamp = new THREE.MeshStandardMaterial({ color: '#FFF6D8', emissive: '#FFF0C0', emissiveIntensity: 0.4 })

/**
 * The lower-body wrap of the KFUPM campus buses: a blue sky over green hills with graduates,
 * a gold cap and a star, "Dream Big & Accomplish" and the university name. Drawn once on a canvas.
 */
let wrapTexture: THREE.CanvasTexture | null = null
function busWrap() {
  if (wrapTexture) return wrapTexture
  const W = 1024
  const H = 128
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const sky = g.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#1F4E9A')
  sky.addColorStop(0.55, '#3C86D0')
  sky.addColorStop(1, '#8CC8EE')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  // clouds
  g.fillStyle = 'rgba(255,255,255,0.85)'
  for (const [x, y, r] of [[90, 70, 16], [115, 64, 20], [140, 72, 14], [560, 60, 14], [585, 54, 18], [610, 62, 13], [880, 70, 15], [902, 64, 18]]) {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  // green hills along the bottom
  g.fillStyle = '#4FA83D'
  g.beginPath()
  g.moveTo(0, H)
  for (let x = 0; x <= W; x += 16) g.lineTo(x, H - 26 - Math.sin(x / 70) * 9 - Math.sin(x / 23) * 3)
  g.lineTo(W, H)
  g.fill()
  g.fillStyle = '#78C247'
  g.fillRect(0, H - 10, W, 10)
  // star and slogan (front half)
  const star = (cx: number, cy: number, r: number) => {
    g.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2
      const rr = i % 2 ? r * 0.45 : r
      g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
    }
    g.closePath()
    g.fill()
  }
  g.fillStyle = '#F5C542'
  star(250, 34, 15)
  star(700, 30, 9)
  g.fillStyle = '#FFFFFF'
  g.font = 'bold 22px system-ui, sans-serif'
  g.textAlign = 'left'
  g.fillText('نحلم ونحقق', 280, 32)
  g.font = '600 17px system-ui, sans-serif'
  g.fillText('Dream Big & Accomplish', 280, 55)
  // graduates: a male graduate in a white thobe and bisht, a female graduate in a black gown
  const person = (x: number, robe: string, trim: string, head: string) => {
    g.fillStyle = robe
    g.beginPath()
    g.moveTo(x - 13, H - 14)
    g.lineTo(x - 9, H - 70)
    g.lineTo(x + 9, H - 70)
    g.lineTo(x + 13, H - 14)
    g.fill()
    g.fillStyle = trim
    g.fillRect(x - 2, H - 70, 4, 56)
    g.fillStyle = '#E2B48C'
    g.beginPath()
    g.arc(x, H - 79, 8, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = head
    g.beginPath()
    g.arc(x, H - 82, 9, Math.PI, 0)
    g.fill()
  }
  person(770, '#FFFFFF', '#C9A227', '#FFFFFF')
  person(805, '#1E1E1E', '#2B6CD9', '#1E1E1E')
  // gold mortarboard
  g.fillStyle = '#E2A935'
  g.beginPath()
  g.moveTo(838, 42)
  g.lineTo(870, 30)
  g.lineTo(902, 42)
  g.lineTo(870, 54)
  g.fill()
  g.fillRect(858, 46, 24, 14)
  // university name plate
  g.fillStyle = '#FFFFFF'
  g.font = 'bold 24px system-ui, sans-serif'
  g.fillText('KFUPM', 920, 30)
  wrapTexture = new THREE.CanvasTexture(c)
  wrapTexture.colorSpace = THREE.SRGBColorSpace
  wrapTexture.anisotropy = 4
  return wrapTexture
}

const WHEELS = [
  [-1.1, 3.4],
  [1.1, 3.4],
  [-1.1, -3.2],
  [1.1, -3.2],
] as const

/**
 * A KFUPM campus bus, after the real ones: white roof, tinted glass all along the side, and the
 * illustrated blue-and-green wrap on the lower body. The graduate's line colour shows on the
 * destination sign. Drawn ×1.5 (like the figure, enlarged), so it reads from the chase camera.
 * Faces +z (the walk direction); doors on the right (+x).
 */
const Bus = forwardRef<THREE.Group, { color: string }>(function Bus({ color }, ref) {
  const sign = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.25 }), [color])
  const wrap = useMemo(() => new THREE.MeshStandardMaterial({ map: busWrap(), roughness: 0.5 }), [])
  return (
    <group ref={ref} visible={false} scale={1.5}>
      {/* white shell: lower body and roof */}
      <mesh material={busWhite} position-y={0.95} castShadow>
        <boxGeometry args={[2.5, 1.2, 11]} />
      </mesh>
      <mesh material={busWhite} position-y={2.9} castShadow>
        <boxGeometry args={[2.5, 0.4, 11]} />
      </mesh>
      {/* tinted glass band all round */}
      <mesh material={busGlass} position-y={2.1}>
        <boxGeometry args={[2.46, 1.2, 10.96]} />
      </mesh>
      {/* the illustrated wrap on both sides of the lower body */}
      {[-1, 1].map((side) => (
        <mesh key={`w${side}`} material={wrap} position={[side * 1.262, 0.98, 0]} rotation-y={(side * Math.PI) / 2}>
          <planeGeometry args={[11, 1.14]} />
        </mesh>
      ))}
      {/* doors on the right: glass to the ground, front and middle */}
      {[4.4, 0.4].map((z) => (
        <mesh key={`d${z}`} material={busGlass} position={[1.27, 1.55, z]}>
          <boxGeometry args={[0.03, 2.3, 1.15]} />
        </mesh>
      ))}
      {/* roof units */}
      {[-2.8, 1.6].map((z) => (
        <mesh key={z} material={roofGrey} position={[0, 3.22, z]}>
          <boxGeometry args={[1.7, 0.26, 2.4]} />
        </mesh>
      ))}
      {/* front: big windscreen, line-colour destination sign, headlights */}
      <mesh material={busGlass} position={[0, 1.95, 5.51]}>
        <boxGeometry args={[2.3, 1.5, 0.04]} />
      </mesh>
      <mesh material={sign} position={[0, 2.88, 5.52]}>
        <boxGeometry args={[1.7, 0.26, 0.04]} />
      </mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={`l${x}`} material={lamp} position={[x, 0.75, 5.52]}>
          <boxGeometry args={[0.4, 0.14, 0.04]} />
        </mesh>
      ))}
      {/* rear window */}
      <mesh material={busGlass} position={[0, 2.15, -5.51]}>
        <boxGeometry args={[2.1, 0.9, 0.04]} />
      </mesh>
      {/* wheel arches, tyres and silver hubs */}
      {WHEELS.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0.5, z]}>
          <mesh material={arch} position-x={Math.sign(x) * 0.12} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.66, 0.66, 0.3, 16, 1, true, -Math.PI / 2, Math.PI]} />
          </mesh>
          <mesh material={tyre} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.5, 0.5, 0.4, 16]} />
          </mesh>
          <mesh material={hub} position-x={Math.sign(x) * 0.21} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.28, 0.28, 0.02, 16]} />
          </mesh>
        </group>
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
