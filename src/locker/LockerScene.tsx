import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useTexture } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { banner, floorTiles, glowSprite, lockerFront, lockerInner, LOCKER_BLUE, mirrorGlass, pennant, shaftGradient, stickyNote, wallBlocks } from './textures'
import { Appear, Bisht, Diploma, ENV_H, Envelope, GhutraIgal, Gown, Hanger, Mortarboard, type EnvelopeState } from './LockerItems'
import type { Gender, Lang } from '../data/types'
import { ShelfLetters } from './ShelfLetters'
import type { Letter } from '../logic/letters'

/**
 * The locker: one open, classic blue school locker in a sunlit hallway, shot like the opening
 * of a high-school movie. The camera dollies in, the door swings open, and everything the
 * graduate has collected is inside. Units are metres.
 */
const W = 0.42 // locker width
const H = 1.85 // locker height (body)
const D = 0.48 // depth
const BASE = 0.12 // kick plate
const PITCH = W + 0.008
const DOOR_OPEN = -2.06 // ≈ -118°
const SHELF_Y = BASE + 1.5
const ROD_Y = SHELF_Y - 0.07

export interface LockerSceneProps {
  lang: Lang
  gender: Gender
  sash: string
  name: string
  has: { gown: boolean; certificate: boolean }
  envelopes: { slot: number; state: EnvelopeState; name: string | null }[]
  fresh: string | null
  focus: 'locker' | 'door'
  reduced: boolean
  low: boolean
  onEnvelope: (slot: number) => void
  /** received letters, newest first */
  letters: Letter[]
  onLetters: () => void
}

export function LockerScene(props: LockerSceneProps) {
  const dpr = Math.min(window.devicePixelRatio || 1, props.low ? 1.25 : 2)
  return (
    <Canvas
      className="locker__canvas"
      dpr={[1, dpr]}
      shadows={props.low ? false : { type: THREE.PCFShadowMap }}
      camera={{ fov: 34, near: 0.05, far: 40, position: [2.6, 1.7, 6.2] }}
      gl={{ antialias: !props.low, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
      }}
      aria-hidden="true"
    >
      <color attach="background" args={['#1A2226']} />
      <fog attach="fog" args={['#2A2620', 5, 14]} />
      <Lighting low={props.low} />
      <Hallway lang={props.lang} />
      <Suspense fallback={null}>
        <HeroLocker {...props} />
      </Suspense>
      {!props.low && <Dust reduced={props.reduced} />}
      <Director focus={props.focus} reduced={props.reduced} />
    </Canvas>
  )
}

/* ---------- light: warm late-afternoon sun through a window, cool corridor fill ---------- */

function Lighting({ low }: { low: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  useEffect(() => {
    if (sun.current) sun.current.target.position.set(0, 1, 0)
  }, [])
  const shaft = useMemo(() => shaftGradient(), [])
  return (
    <>
      <hemisphereLight args={['#BFD4E6', '#4A3B2A', 0.55]} />
      <directionalLight
        ref={sun}
        color="#FFD39A"
        intensity={2.6}
        position={[2.4, 3.2, 2.2]}
        castShadow={!low}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={2.4}
        shadow-camera-bottom={-0.4}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* fluorescent tubes down the corridor */}
      <pointLight color="#DDE9FF" intensity={1.4} distance={5} decay={1.6} position={[-1.2, 2.6, 1.4]} />
      {/* god-ray shaft (additive) */}
      <mesh position={[0.95, 1.6, 0.95]} rotation={[0, -0.75, 0.62]}>
        <planeGeometry args={[0.9, 3.4]} />
        <meshBasicMaterial map={shaft} transparent opacity={0.32} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </>
  )
}

/* ---------- the corridor: tiled floor, cinderblock wall, a bank of closed lockers ---------- */

function Hallway({ lang }: { lang: Lang }) {
  const floor = useMemo(() => floorTiles(), [])
  const wall = useMemo(() => wallBlocks(), [])
  const sign = useMemo(() => banner(lang), [lang])
  const kick = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1C4D66', roughness: 0.7 }), [])
  const body = useMemo(() => new THREE.MeshStandardMaterial({ color: LOCKER_BLUE, roughness: 0.5, metalness: 0.35 }), [])
  const neighbours = useMemo(() => {
    const out: { x: number; label: string | null; tone: number }[] = []
    for (let k = -7; k <= 7; k++) {
      if (k === 0) continue
      out.push({ x: k * PITCH, label: Math.abs(k) <= 2 ? String(57 + k) : null, tone: (k * 7919) % 3 - 1 })
    }
    return out
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial map={floor} roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh position={[0, 2, -D / 2 - 0.02]} receiveShadow>
        <planeGeometry args={[14, 4]} />
        <meshStandardMaterial map={wall} roughness={0.95} />
      </mesh>
      {/* KFUPM green stripe + Class of 57 banner above the lockers */}
      <mesh position={[0, BASE + H + 0.12, -D / 2 - 0.015]}>
        <planeGeometry args={[14, 0.08]} />
        <meshStandardMaterial color="#009767" roughness={0.8} />
      </mesh>
      <mesh position={[0.2, BASE + H + 0.46, -D / 2 - 0.01]}>
        <planeGeometry args={[2.2, 0.34]} />
        <meshStandardMaterial map={sign} roughness={0.9} />
      </mesh>
      <mesh position={[0, BASE / 2, 0.02]} material={kick} receiveShadow>
        <boxGeometry args={[14, BASE, D - 0.02]} />
      </mesh>
      {neighbours.map((n) => (
        <group key={n.x} position={[n.x, BASE, 0]}>
          <mesh position={[0, H / 2, 0]} material={body} castShadow receiveShadow>
            <boxGeometry args={[W, H, D]} />
          </mesh>
          <mesh position={[0, H / 2, D / 2 + 0.001]}>
            <planeGeometry args={[W - 0.01, H - 0.01]} />
            <meshStandardMaterial map={lockerFront(n.label, n.tone)} roughness={0.45} metalness={0.3} />
          </mesh>
          <Handle />
        </group>
      ))}
    </group>
  )
}

const chromeMat = new THREE.MeshStandardMaterial({ color: '#D5DADF', metalness: 0.9, roughness: 0.22 })

function Handle({ padlock = true }: { padlock?: boolean }) {
  return (
    <group position={[W / 2 - 0.06, H * 0.5, D / 2 + 0.012]}>
      <mesh material={chromeMat}>
        <boxGeometry args={[0.045, 0.1, 0.018]} />
      </mesh>
      {padlock && (
        <group position={[0, -0.075, 0.016]}>
          <mesh material={chromeMat}>
            <boxGeometry args={[0.04, 0.045, 0.016]} />
          </mesh>
          <mesh material={chromeMat} position-y={0.03}>
            <torusGeometry args={[0.014, 0.0035, 6, 14, Math.PI]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/* ---------- the hero locker ---------- */

function HeroLocker(p: LockerSceneProps) {
  const inner = useMemo(() => new THREE.MeshStandardMaterial({ map: lockerInner(), roughness: 0.7, metalness: 0.2 }), [])
  const shell = useMemo(() => new THREE.MeshStandardMaterial({ color: LOCKER_BLUE, roughness: 0.5, metalness: 0.35 }), [])
  const shelfMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2A6D8F', roughness: 0.55, metalness: 0.3 }), [])
  const door = useRef<THREE.Group>(null)
  const glow = useRef<THREE.PointLight>(null)
  const angle = useRef(p.reduced ? DOOR_OPEN : 0)
  const vel = useRef(0)
  const t0 = useRef<number | null>(null)
  const female = p.gender === 'female'

  useFrame((st, dt) => {
    if (t0.current == null) t0.current = st.clock.elapsedTime
    const t = st.clock.elapsedTime - t0.current
    // door: closed for a beat, then swings open on a damped spring (with a little rattle)
    const target = p.reduced || t > 0.9 ? DOOR_OPEN : 0
    const k = 38
    const c = 7.5
    const step = Math.min(dt, 1 / 30)
    vel.current += (k * (target - angle.current) - c * vel.current) * step
    angle.current += vel.current * step
    if (p.reduced) angle.current = DOOR_OPEN
    if (door.current) door.current.rotation.y = angle.current
    // the warm interior light comes on as the door opens
    if (glow.current) glow.current.intensity = THREE.MathUtils.clamp(angle.current / DOOR_OPEN, 0, 1) * 1.6
  })

  const wall = 0.012
  return (
    <group position={[0, BASE, 0]}>
      {/* body: back, sides, top, bottom (open at the front) */}
      <mesh material={inner} position={[0, H / 2, -D / 2 + wall / 2]} receiveShadow>
        <boxGeometry args={[W, H, wall]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={shell} position={[s * (W / 2 - wall / 2), H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[wall, H, D]} />
        </mesh>
      ))}
      <mesh material={shell} position={[0, H - wall / 2, 0]} castShadow>
        <boxGeometry args={[W, wall, D]} />
      </mesh>
      <mesh material={inner} position={[0, wall / 2, 0]} receiveShadow>
        <boxGeometry args={[W, wall, D]} />
      </mesh>
      {/* inner side faces (darker paint) */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={inner} position={[s * (W / 2 - wall - 0.0005), H / 2, 0]} rotation-y={(-s * Math.PI) / 2} receiveShadow>
          <planeGeometry args={[D, H]} />
        </mesh>
      ))}
      {/* shelf + hanging rod + coat hook */}
      <mesh material={shelfMat} position={[0, SHELF_Y - BASE, 0]} castShadow receiveShadow>
        <boxGeometry args={[W - 2 * wall, 0.014, D - 0.02]} />
      </mesh>
      <mesh material={chromeMat} position={[0, ROD_Y - BASE, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.008, 0.008, W - 2 * wall, 10]} />
      </mesh>
      <pointLight ref={glow} color="#FFC27A" intensity={0} distance={1.4} decay={2} position={[0, SHELF_Y - BASE - 0.05, 0.12]} />

      {/* top shelf: headwear + diploma */}
      <Appear ghost={!p.has.gown} fresh={p.fresh === 'gown'} reduced={p.reduced} position={[-0.07, SHELF_Y - BASE + 0.007, 0.02]}>
        {female ? <Mortarboard /> : <GhutraIgal />}
      </Appear>
      <Appear ghost={!p.has.certificate} fresh={p.fresh === 'certificate'} reduced={p.reduced} position={[0.1, SHELF_Y - BASE + 0.007, 0.05]}>
        <Diploma />
      </Appear>

      {/* letters from others, piled at the front of the shelf */}
      <ShelfLetters letters={p.letters} onOpen={p.onLetters} position={[0, SHELF_Y - BASE + 0.007, 0.162]} />

      {/* the gown on its hanger (the hanger is always there; the gown appears once collected) */}
      <group position={[0, ROD_Y - BASE - 0.06, 0.02]}>
        <Hanger />
        <Appear ghost={!p.has.gown} fresh={p.fresh === 'gown'} reduced={p.reduced} position={[0, -0.02, 0]}>
          {female ? <Gown sash={p.sash} /> : <Bisht />}
        </Appear>
      </group>

      {/* bottom: a stack of books */}
      <Books />

      {/* the door, hinged on the left edge */}
      <group ref={door} position={[-W / 2, 0, D / 2]}>
        <group position={[W / 2, 0, 0]}>
          <mesh material={shell} position={[0, H / 2, 0]} castShadow>
            <boxGeometry args={[W - 0.004, H - 0.004, 0.02]} />
          </mesh>
          <mesh position={[0, H / 2, 0.0105]}>
            <planeGeometry args={[W - 0.01, H - 0.01]} />
            <meshStandardMaterial map={lockerFront('57')} roughness={0.45} metalness={0.3} />
          </mesh>
          <Handle padlock={false} />
          {/* inside of the door (faces the camera when open) */}
          <group position={[0, 0, -0.0105]} rotation-y={Math.PI}>
            <mesh material={inner} position={[0, H / 2, 0]}>
              <planeGeometry args={[W - 0.01, H - 0.01]} />
            </mesh>
            <DoorInside {...p} />
          </group>
        </group>
      </group>
    </group>
  )
}

function Books() {
  const books = useMemo(
    () => [
      { c: '#115F66', w: 0.26, h: 0.045, r: 0.03 },
      { c: '#009767', w: 0.24, h: 0.035, r: -0.06 },
      { c: '#AA8A6D', w: 0.25, h: 0.05, r: 0.08 },
      { c: '#8E1F2F', w: 0.22, h: 0.03, r: -0.02 },
    ],
    [],
  )
  let y = 0.012
  return (
    <group position={[0, 0, -0.02]}>
      {books.map((b, i) => {
        const yy = y + b.h / 2
        y += b.h
        return (
          <mesh key={i} position={[0.01, yy, 0]} rotation-y={b.r} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, 0.3]} />
            <meshStandardMaterial color={b.c} roughness={0.75} />
          </mesh>
        )
      })}
    </group>
  )
}

/** Mirror, a polaroid of the graduate, a pennant, a sticky note and the invitation basket. */
function DoorInside(p: LockerSceneProps) {
  const photo = useTexture(p.gender === 'female' ? '/img/avatar-female.jpg' : '/img/avatar-male.jpg')
  photo.colorSpace = THREE.SRGBColorSpace
  const note = useMemo(() => stickyNote(p.lang === 'ar' ? 'قدّها!\n✦ 57' : 'You got\nthis! ✦'), [p.lang])
  const flag = useMemo(() => pennant(), [])
  const pennantGeo = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(0, 0.06), new THREE.Vector2(0.3, 0), new THREE.Vector2(0, -0.06)])
    const g = new THREE.ShapeGeometry(s)
    // map the pennant texture across the triangle
    const uv = g.attributes.uv as THREE.BufferAttribute
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.3, (pos.getY(i) + 0.06) / 0.12)
    return g
  }, [])
  const wire = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2B2F33', metalness: 0.7, roughness: 0.4 }), [])

  return (
    <group>
      {/* mirror */}
      <mesh position={[0, 1.6, 0.004]}>
        <boxGeometry args={[0.28, 0.26, 0.006]} />
        <meshStandardMaterial map={mirrorGlass()} emissiveMap={mirrorGlass()} emissive="#6F858F" metalness={0.2} roughness={0.15} />
      </mesh>
      <mesh position={[0, 1.6, 0.002]}>
        <boxGeometry args={[0.3, 0.28, 0.004]} />
        <meshStandardMaterial color="#1E2226" roughness={0.6} />
      </mesh>
      {/* pennant */}
      <mesh geometry={pennantGeo} position={[-0.15, 1.38, 0.006]} rotation-z={-0.06}>
        <meshStandardMaterial map={flag} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* polaroid with tape */}
      <group position={[-0.075, 1.15, 0.006]} rotation-z={0.07}>
        <mesh>
          <boxGeometry args={[0.13, 0.155, 0.002]} />
          <meshStandardMaterial color="#FBFAF6" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.012, 0.0015]}>
          <planeGeometry args={[0.112, 0.112]} />
          <meshStandardMaterial map={photo} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.08, 0.003]} rotation-z={-0.1}>
          <planeGeometry args={[0.07, 0.022]} />
          <meshStandardMaterial color="#F3EFD8" transparent opacity={0.6} />
        </mesh>
      </group>
      {/* sticky note */}
      <mesh position={[0.1, 1.15, 0.006]} rotation-z={-0.08}>
        <planeGeometry args={[0.12, 0.12]} />
        <meshStandardMaterial map={note} roughness={0.95} />
      </mesh>
      {/* a magnet */}
      <mesh position={[0.1, 1.205, 0.012]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, 0.01, 12]} />
        <meshStandardMaterial color="#F0BA4F" roughness={0.4} />
      </mesh>

      {/* invitation basket: a wire organiser holding the envelopes */}
      <group position={[0, 0.78, 0]}>
        <mesh material={wire} position={[0, -0.06, 0.05]}>
          <boxGeometry args={[0.36, 0.006, 0.09]} />
        </mesh>
        <mesh material={wire} position={[0, -0.042, 0.095]}>
          <boxGeometry args={[0.36, 0.03, 0.004]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={wire} position={[s * 0.18, -0.035, 0.05]}>
            <boxGeometry args={[0.004, 0.05, 0.09]} />
          </mesh>
        ))}
        {/* standing on the basket's floor, leaning back against the door, one overlapping the other */}
        {p.envelopes.map((e, i) => (
          <group key={e.slot} position={[(i - (p.envelopes.length - 1) / 2) * 0.136, -0.057, 0.045 + i * 0.022]} rotation-x={-0.16}>
            <group position-y={ENV_H / 2}>
              <Envelope slot={e.slot} state={e.state} name={e.name} onPick={p.onEnvelope} reduced={p.reduced} />
            </group>
          </group>
        ))}
        {/* camera focus point for the invitation close-up */}
        <object3D name="door-focus" position={[0, 0.02, 0.05]} />
      </group>
    </group>
  )
}

/* ---------- dust motes drifting in the sunbeam ---------- */

function Dust({ reduced }: { reduced: boolean }) {
  const pts = useRef<THREE.Points>(null)
  const N = 160
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      a[i * 3] = -0.6 + Math.random() * 1.8
      a[i * 3 + 1] = 0.3 + Math.random() * 2
      a[i * 3 + 2] = 0.1 + Math.random() * 1.4
    }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    return g
  }, [])
  const sprite = useMemo(() => glowSprite(), [])
  useFrame((st, dt) => {
    if (reduced || !pts.current) return
    const a = (pts.current.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array
    const t = st.clock.elapsedTime
    for (let i = 0; i < N; i++) {
      a[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.02
      a[i * 3 + 1] += (Math.cos(t * 0.2 + i * 1.7) * 0.5 - 0.15) * dt * 0.03
      if (a[i * 3 + 1] < 0.2) a[i * 3 + 1] = 2.3
    }
    pts.current.geometry.attributes.position.needsUpdate = true
  })
  return (
    <points ref={pts} geometry={geo}>
      <pointsMaterial map={sprite} size={0.014} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} color="#FFE3B0" />
    </points>
  )
}

/* ---------- camera: dolly-in establishing shot, then a gently limited orbit ---------- */

const LOCKER_POSE = { pos: new THREE.Vector3(1.15, 1.32, 3.05), target: new THREE.Vector3(-0.08, 1.02, 0) }

function Director({ focus, reduced }: { focus: 'locker' | 'door'; reduced: boolean }) {
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const controls = useRef<OrbitControlsImpl>(null)
  const intro = useRef(reduced ? 1 : 0)
  const gliding = useRef(true)
  const want = useRef({ pos: LOCKER_POSE.pos.clone(), target: LOCKER_POSE.target.clone() })
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), n: new THREE.Vector3(), q: new THREE.Quaternion() }), [])
  const from = useMemo(() => new THREE.Vector3(2.6, 1.7, 6.2), [])

  // portrait phones need more distance to fit the locker
  const portrait = size.width / Math.max(1, size.height) < 0.8

  useEffect(() => {
    gliding.current = true
  }, [focus, portrait])

  useEffect(() => {
    if (reduced) {
      camera.position.copy(LOCKER_POSE.pos)
      controls.current?.target.copy(LOCKER_POSE.target)
    }
  }, [reduced, camera])

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    // desired pose
    if (focus === 'door') {
      const f = scene.getObjectByName('door-focus')
      if (f) {
        f.getWorldPosition(tmp.p)
        f.getWorldQuaternion(tmp.q)
        tmp.n.set(0, 0, 1).applyQuaternion(tmp.q)
        const wide = size.width >= 760
        const dist = portrait ? 1.25 : wide ? 0.9 : 0.72
        want.current.target.copy(tmp.p).add(new THREE.Vector3(0, portrait ? -0.2 : -0.02, 0))
        want.current.pos.copy(tmp.p).addScaledVector(tmp.n, dist).add(new THREE.Vector3(0.05, 0.16, 0.12))
        if (wide) {
          // the letter sits on the right: slide the view so the envelopes stay in the left half
          const right = new THREE.Vector3().subVectors(want.current.target, want.current.pos).cross(THREE.Object3D.DEFAULT_UP).normalize()
          want.current.target.addScaledVector(right, 0.2)
          want.current.pos.addScaledVector(right, 0.2)
        }
      }
    } else {
      want.current.target.copy(LOCKER_POSE.target)
      want.current.pos.copy(LOCKER_POSE.pos)
      if (portrait) want.current.pos.sub(LOCKER_POSE.target).multiplyScalar(1.45).add(LOCKER_POSE.target)
    }

    if (intro.current < 1) {
      intro.current = Math.min(1, intro.current + dt / 2.6)
      const k = intro.current
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      camera.position.lerpVectors(from, want.current.pos, e)
      c.target.copy(want.current.target)
      c.enabled = false
      if (intro.current >= 1) gliding.current = false
      return
    }
    c.enabled = true
    if (gliding.current) {
      const r = reduced ? 1 : 1 - Math.exp(-3.2 * dt)
      camera.position.lerp(want.current.pos, r)
      c.target.lerp(want.current.target, r)
      if (camera.position.distanceTo(want.current.pos) < 0.004) gliding.current = false
    }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.1}
      rotateSpeed={0.45}
      minDistance={0.55}
      maxDistance={4.6}
      minPolarAngle={1.05}
      maxPolarAngle={1.75}
      minAzimuthAngle={-0.35}
      maxAzimuthAngle={1.25}
      onStart={() => {
        gliding.current = false
      }}
    />
  )
}
