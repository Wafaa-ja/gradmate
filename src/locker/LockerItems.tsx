import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { envelopePaper } from './textures'

/** Shared look for items the graduate has not collected yet: a faint chalk-white outline. */
export const ghostMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.05, depthWrite: false })

/* ---------- fabric ---------- */

/** Soft vertical fold shading, tiled in metres (extrude caps use x/y as UVs). */
function foldTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 4
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 128, 0)
  g.addColorStop(0, '#9A9A9A')
  g.addColorStop(0.25, '#FFFFFF')
  g.addColorStop(0.55, '#B8B8B8')
  g.addColorStop(0.8, '#F2F2F2')
  g.addColorStop(1, '#9A9A9A')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 4)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / 0.075, 1)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const folds = foldTexture()

const fabric = (color: string) =>
  new THREE.MeshPhysicalMaterial({ color, map: folds, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#2a2c34') })
const satin = (color: string) =>
  new THREE.MeshPhysicalMaterial({ color, map: folds, roughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3), clearcoat: 0.25 })
export const goldMat = new THREE.MeshStandardMaterial({ color: '#D4A548', metalness: 0.85, roughness: 0.3 })
const chrome = new THREE.MeshStandardMaterial({ color: '#C8CDD2', metalness: 0.9, roughness: 0.25 })
const wood = new THREE.MeshStandardMaterial({ color: '#8A5A33', roughness: 0.55 })
const whiteCloth = new THREE.MeshStandardMaterial({ color: '#F6F4EE', roughness: 0.9, map: folds })
const blackCord = new THREE.MeshStandardMaterial({ color: '#0F0F10', roughness: 0.5 })

function extrude(pts: [number, number][], depth: number, bevel = 0.01) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 })
  g.translate(0, 0, -depth / 2)
  g.computeVertexNormals()
  return g
}

const mirror = (right: [number, number][]) => [...right, ...right.slice().reverse().map(([x, y]) => [-x, y] as [number, number])]

/* ---------- appear / ghost wrapper ---------- */

/**
 * Wraps an item. `ghost` swaps every mesh to the faint outline material (not yet collected);
 * `fresh` drops the item into place with a little bounce and a gold sparkle (just collected).
 */
export function Appear({ ghost, fresh, reduced, children, ...props }: { ghost: boolean; fresh: boolean; reduced: boolean; children: ReactNode } & ThreeElements['group']) {
  const g = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const t = useRef(fresh && !reduced ? 0 : 1)

  useLayoutEffect(() => {
    g.current?.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      if (ghost) {
        if (!m.userData.mat) m.userData.mat = m.material
        m.material = ghostMat
        m.castShadow = false
      } else if (m.userData.mat) {
        m.material = m.userData.mat
        m.castShadow = true
      } else m.castShadow = true
    })
  })

  useFrame((_, dt) => {
    if (!g.current || t.current >= 1.6) return
    t.current = Math.min(1.6, t.current + dt / 1.1)
    const k = Math.min(1, t.current)
    // ease-out-back drop
    const c = 1.9
    const e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2)
    g.current.position.y = (props.position as number[] | undefined)?.[1] ?? 0
    g.current.position.y += (1 - e) * 0.55
    g.current.scale.setScalar(0.85 + 0.15 * e)
    if (light.current) light.current.intensity = Math.max(0, Math.sin(Math.min(1, t.current / 1.6) * Math.PI)) * 3
  })

  return (
    <group ref={g} {...props}>
      {children}
      {fresh && !reduced && <pointLight ref={light} color="#FFCF6B" intensity={0} distance={1.2} decay={2} position={[0, 0, 0.3]} />}
    </group>
  )
}

/* ---------- hanger ---------- */

export function Hanger() {
  const bar = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.175, -0.035, 0),
      new THREE.Vector3(-0.08, -0.005, 0),
      new THREE.Vector3(0, 0.012, 0),
      new THREE.Vector3(0.08, -0.005, 0),
      new THREE.Vector3(0.175, -0.035, 0),
    ])
    return new THREE.TubeGeometry(curve, 24, 0.011, 8)
  }, [])
  return (
    <group>
      <mesh geometry={bar} material={wood} castShadow />
      <mesh material={chrome} position={[0, 0.05, 0]} rotation-z={Math.PI * 0.08}>
        <torusGeometry args={[0.022, 0.003, 6, 20, Math.PI * 1.3]} />
      </mesh>
      <mesh material={chrome} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.03, 6]} />
      </mesh>
    </group>
  )
}

/* ---------- garments (hang from the hanger; y = 0 at the shoulders) ---------- */

/** The university bisht: open-front black cloak, copper satin shoulders, gold trim, emblem. */
export function Bisht() {
  const geo = useMemo(
    () =>
      extrude(
        mirror([
          [0.045, 0.01],
          [0.17, -0.03],
          [0.205, -0.12],
          [0.21, -0.6],
          [0.2, -0.62],
          [0.19, -1.06],
          [0.03, -1.08],
        ]),
        0.05,
      ),
    [],
  )
  const yoke = useMemo(
    () =>
      extrude(
        [
          [0.05, 0.012],
          [0.17, -0.028],
          [0.207, -0.12],
          [0.209, -0.3],
          [0.17, -0.22],
          [0.09, -0.1],
          [0.06, -0.03],
        ],
        0.056,
        0.006,
      ),
    [],
  )
  const mats = useMemo(() => ({ black: fabric('#0A0A0C'), copper: satin('#C9612A'), lining: fabric('#030304') }), [])
  return (
    <group>
      <mesh geometry={geo} material={mats.black} castShadow receiveShadow />
      {[1, -1].map((s) => (
        <mesh key={s} geometry={yoke} material={mats.copper} scale={[s, 1, 1]} position-z={0.004} castShadow />
      ))}
      {/* open front: dark lining between the gold-trimmed edges */}
      <mesh material={mats.lining} position={[0, -0.55, 0.031]}>
        <boxGeometry args={[0.07, 1.04, 0.004]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} material={goldMat} position={[s * 0.043, -0.54, 0.037]} rotation-z={s * -0.012}>
          <boxGeometry args={[0.016, 1.07, 0.006]} />
        </mesh>
      ))}
      <mesh material={goldMat} position={[0, -0.005, 0.035]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.045, 0.006, 6, 20, Math.PI]} />
      </mesh>
      {/* embroidered emblem */}
      <mesh material={goldMat} position={[0.115, -0.2, 0.036]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.022, 0.022, 0.005, 8]} />
      </mesh>
    </group>
  )
}

/** Female graduation gown with bell sleeves and the college-colour sash. */
export function Gown({ sash }: { sash: string }) {
  const geo = useMemo(
    () =>
      extrude(
        mirror([
          [0.05, 0.01],
          [0.15, -0.03],
          [0.2, -0.3],
          [0.215, -0.6],
          [0.15, -0.62],
          [0.165, -1.08],
          [0.03, -1.09],
        ]),
        0.05,
      ),
    [],
  )
  const mats = useMemo(() => ({ black: fabric('#0A0A0D'), sash: satin(sash) }), [sash])
  return (
    <group>
      <mesh geometry={geo} material={mats.black} castShadow receiveShadow />
      {/* sash: V around the neck, then two panels down the front */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh material={mats.sash} position={[s * 0.055, -0.1, 0.036]} rotation-z={s * 0.28}>
            <boxGeometry args={[0.045, 0.22, 0.008]} />
          </mesh>
          <mesh material={mats.sash} position={[s * 0.035, -0.45, 0.037]}>
            <boxGeometry args={[0.045, 0.5, 0.008]} />
          </mesh>
          <mesh material={goldMat} position={[s * 0.035, -0.705, 0.037]}>
            <boxGeometry args={[0.045, 0.012, 0.009]} />
          </mesh>
        </group>
      ))}
      <mesh material={goldMat} position={[0, -0.005, 0.035]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.045, 0.005, 6, 20, Math.PI]} />
      </mesh>
    </group>
  )
}

/* ---------- headwear (sits on the top shelf) ---------- */

/** Folded white ghutra with a black double igal on top. */
export function GhutraIgal() {
  const fold = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.14, 0), new THREE.Vector2(0.14, 0), new THREE.Vector2(0, 0.17)])
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  return (
    <group>
      <mesh geometry={fold} material={whiteCloth} position={[0, 0.008, 0.08]} castShadow receiveShadow />
      <mesh material={blackCord} position={[0, 0.05, 0]} rotation-x={Math.PI / 2} castShadow>
        <torusGeometry args={[0.075, 0.009, 8, 32]} />
      </mesh>
      <mesh material={blackCord} position={[0, 0.067, 0]} rotation-x={Math.PI / 2} castShadow>
        <torusGeometry args={[0.07, 0.008, 8, 32]} />
      </mesh>
    </group>
  )
}

/** Mortarboard with a gold tassel hanging over the shelf edge. */
export function Mortarboard() {
  const black = useMemo(() => new THREE.MeshStandardMaterial({ color: '#141417', roughness: 0.7 }), [])
  return (
    <group>
      <mesh material={black} position-y={0.035} castShadow>
        <cylinderGeometry args={[0.085, 0.09, 0.07, 20]} />
      </mesh>
      <mesh material={black} position-y={0.075} rotation-y={Math.PI / 4 + 0.2} castShadow>
        <boxGeometry args={[0.24, 0.01, 0.24]} />
      </mesh>
      <mesh material={goldMat} position-y={0.083}>
        <cylinderGeometry args={[0.012, 0.012, 0.008, 10]} />
      </mesh>
      {/* tassel cord over the front edge */}
      <mesh material={goldMat} position={[0.03, 0.08, 0.07]} rotation-x={Math.PI / 2 - 0.1} rotation-z={0.4}>
        <cylinderGeometry args={[0.003, 0.003, 0.15, 5]} />
      </mesh>
      <mesh material={goldMat} position={[0.06, 0.0, 0.16]}>
        <cylinderGeometry args={[0.006, 0.014, 0.08, 8]} />
      </mesh>
    </group>
  )
}

/** Rolled diploma tied with a green ribbon and a gold seal. */
export function Diploma() {
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ color: '#F3EBD6', roughness: 0.85 }), [])
  const ribbon = useMemo(() => new THREE.MeshStandardMaterial({ color: '#009767', roughness: 0.4 }), [])
  return (
    <group rotation-y={0.5}>
      <mesh material={paper} rotation-z={Math.PI / 2} position-y={0.03} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 0.26, 18]} />
      </mesh>
      <mesh material={ribbon} rotation-y={Math.PI / 2} position-y={0.03}>
        <torusGeometry args={[0.03, 0.006, 6, 20]} />
      </mesh>
      <mesh material={goldMat} position={[0, 0.03, 0.033]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.015, 0.015, 0.006, 12]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} material={ribbon} position={[s * 0.015, -0.005, 0.03]} rotation-z={s * 0.4}>
          <boxGeometry args={[0.01, 0.06, 0.002]} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- invitation envelope ---------- */

export type EnvelopeState = 'blank' | 'draft' | 'sent' | 'locked'

export const ENVELOPE_COLORS = [
  { paper: '#F4F1EA', ink: '#5B4426' }, // ivory
  { paper: '#C08A3E', ink: '#3A2410' }, // kraft gold
]

const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })

const ENV_W = 0.17
export const ENV_H = 0.118
const FLAP = ENV_H * 0.5

/**
 * An envelope, back side out: flap + gold wax seal, like a real invitation.
 * blank: flap open and glowing softly (tap me); draft: closed, name written; sent: sealed.
 */
export function Envelope({
  slot,
  state,
  name,
  onPick,
  reduced,
}: {
  slot: number
  state: EnvelopeState
  name: string | null
  onPick: (slot: number) => void
  reduced: boolean
}) {
  const col = ENVELOPE_COLORS[slot]
  const map = useMemo(() => envelopePaper(col.paper, state === 'blank' || state === 'locked' ? null : name, col.ink), [col, name, state])
  // not yet open: the same paper, just dimmed, so it still reads as an envelope
  const dim = state === 'locked' ? 0.7 : 1
  const body = useMemo(() => new THREE.MeshStandardMaterial({ map, roughness: 0.85, color: new THREE.Color().setScalar(dim) }), [map, dim])
  const flapMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.8, color: new THREE.Color(col.paper).multiplyScalar(0.92 * dim), side: THREE.DoubleSide }),
    [col, dim],
  )
  const edgeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.9, color: new THREE.Color(col.paper).multiplyScalar(0.55 * dim), side: THREE.DoubleSide }),
    [col, dim],
  )
  const flapGeo = useMemo(() => {
    const s = new THREE.Shape([new THREE.Vector2(-ENV_W / 2, 0), new THREE.Vector2(ENV_W / 2, 0), new THREE.Vector2(0, -FLAP)])
    return new THREE.ShapeGeometry(s)
  }, [])
  const group = useRef<THREE.Group>(null)
  const flap = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  const lift = useRef(0)
  const locked = state === 'locked'

  useFrame((st, dt) => {
    const want = hover && !locked ? 1 : 0
    lift.current += (want - lift.current) * (1 - Math.exp(-12 * dt))
    if (group.current) {
      group.current.position.y = lift.current * 0.05
      group.current.position.z = lift.current * 0.02
    }
    if (flap.current) {
      const open = state === 'blank' ? -2.6 + (reduced ? 0 : Math.sin(st.clock.elapsedTime * 2 + slot) * 0.08) : 0
      flap.current.rotation.x += (open - flap.current.rotation.x) * (1 - Math.exp(-6 * dt))
    }
    body.emissive.setRGB(0.12, 0.09, 0.03).multiplyScalar(hover && !locked ? 1 : state === 'blank' && !reduced ? 0.4 + 0.4 * Math.sin(st.clock.elapsedTime * 2.4 + slot) : 0)
  })

  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6 || locked) return // a drag is not a tap
    onPick(slot)
  }

  return (
    <group ref={group}>
      <group
        onClick={pick}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          if (!locked) document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ''
        }}
      >
        <mesh material={body} castShadow>
          <boxGeometry args={[ENV_W, ENV_H, 0.004]} />
        </mesh>
        {/* flap hinged at the top edge */}
        <group ref={flap} position={[0, ENV_H / 2, 0.0028]}>
          {/* a slightly deeper triangle behind draws the flap's edge */}
          <mesh geometry={flapGeo} material={edgeMat} position-z={-0.0003} scale-y={1.07} />
          <mesh geometry={flapGeo} material={flapMat} />
        </group>
        {state === 'sent' && (
          <mesh material={goldMat} position={[0, ENV_H / 2 - FLAP * 0.92, 0.006]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.015, 0.017, 0.006, 16]} />
          </mesh>
        )}
        {/* generous invisible hit area so the envelope is easy to tap on a phone */}
        <mesh material={hitMat}>
          <boxGeometry args={[ENV_W * 1.1, ENV_H * 1.4, 0.04]} />
        </mesh>
      </group>
    </group>
  )
}
