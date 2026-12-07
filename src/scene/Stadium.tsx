import { useStadiumView } from '../stadium/state'
import { Component, Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLLEGE_LIST } from '../data/colleges'
import { useStore } from '../state/store'
import { glbZoneNode } from '../data/colleges'
import { BRAND, M } from './materials'
import { DATA } from '../logic/stations'

const GLB_URL = '/models/kfupm_stadium_web.glb'
useGLTF.preload(GLB_URL)

/** Chair: legs block + seat + back. Faces −x (towards the stage, which is at the west end). */
function chairGeometry(): THREE.BufferGeometry {
  const legs = new THREE.BoxGeometry(0.38, 0.4, 0.38).translate(0, 0.2, 0)
  const seat = new THREE.BoxGeometry(0.46, 0.07, 0.46).translate(0, 0.44, 0)
  const back = new THREE.BoxGeometry(0.06, 0.48, 0.46).translate(0.22, 0.72, 0)
  return mergeGeometries([legs, seat, back])!
}

/** Canvas texture for the side LED screens, in the ceremony's turquoise/green identity. */
function ceremonyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!
  const grd = g.createLinearGradient(0, 0, 0, 512)
  grd.addColorStop(0, BRAND.turquoise)
  grd.addColorStop(1, '#0B3F44')
  g.fillStyle = grd
  g.fillRect(0, 0, 512, 512)
  g.strokeStyle = BRAND.yellow
  g.lineWidth = 6
  g.strokeRect(24, 24, 464, 464)
  g.fillStyle = BRAND.beige
  g.textAlign = 'center'
  g.direction = 'rtl'
  g.font = '700 54px "IBM Plex Sans Arabic", system-ui, sans-serif'
  g.fillText('حفل التخرج', 256, 210)
  g.fillStyle = BRAND.yellow
  g.font = '700 46px "IBM Plex Sans Arabic", system-ui, sans-serif'
  g.fillText(`الدفعة ${DATA.meta.batch}`, 256, 285)
  g.fillStyle = BRAND.green
  g.fillRect(156, 330, 200, 8)
  g.fillStyle = BRAND.beige
  g.font = '600 38px system-ui, sans-serif'
  g.direction = 'ltr'
  g.fillText('KFUPM', 256, 400)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

interface ZoneBox {
  name: string
  box: THREE.Box3
  seats: number
  color: string
}

function StadiumModel({ lowQuality }: { lowQuality: boolean }) {
  const gltf = useGLTF(GLB_URL)
  const profile = useStore((s) => s.profile)
  const myZone = profile ? glbZoneNode(profile.college, profile.gender, profile.degree) : null

  const { scene, zones } = useMemo(() => {
    const scene = gltf.scene.clone(true)
    const zones: ZoneBox[] = []
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const name = mesh.name
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (name.startsWith('web_stands') || name.startsWith('web_stage') || name.startsWith('gate_') || name.startsWith('exit_')) {
        mesh.castShadow = !lowQuality
      }
      mesh.receiveShadow = true
      if (mat?.name?.includes('LED screen')) {
        // screens get our own textured faces below; keep the GLB boxes as dark housings
        mesh.material = M.recess
      }
      const ex = mesh.userData as { kind?: string; seats?: number; college?: string }
      if (ex.kind === 'seat_zone' || ex.kind === 'guest_zone') {
        const box = new THREE.Box3().setFromObject(mesh)
        const college = COLLEGE_LIST.find((c) => c.glb === ex.college)
        zones.push({ name, box, seats: ex.seats ?? 0, color: college?.color ?? '#B9B3A6' })
        // the slab under the chairs reads as a carpet in a muted college tint
        const tint = new THREE.Color(college?.color ?? '#CFC6B4').lerp(new THREE.Color('#ECE0C7'), 0.65)
        mesh.material = new THREE.MeshStandardMaterial({ color: tint, roughness: 1 })
      }
    })
    return { scene, zones }
  }, [gltf, lowQuality])

  // ── instanced chairs: one draw call for every seat in the seating plan (≈3,400) ──
  const chairGeo = useMemo(chairGeometry, [])
  const chairs = useMemo(() => {
    const out: { x: number; z: number; color: THREE.Color }[] = []
    for (const z of zones) {
      const dx = z.box.max.x - z.box.min.x
      const dz = z.box.max.z - z.box.min.z
      const cols = Math.max(1, Math.floor((dz - 0.2) / 0.56))
      const rows = Math.max(1, Math.ceil(z.seats / cols))
      const pitch = Math.min(1.0, (dx - 0.3) / rows)
      const col = new THREE.Color(z.color)
      let n = 0
      for (let r = 0; r < rows && n < z.seats; r++) {
        for (let c = 0; c < cols && n < z.seats; c++, n++) {
          out.push({ x: z.box.min.x + 0.3 + r * pitch, z: z.box.min.z + 0.38 + c * 0.56, color: col })
        }
      }
    }
    return out
  }, [zones])
  const chairRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = chairRef.current
    if (!m) return
    const o = new THREE.Object3D()
    chairs.forEach((c, i) => {
      o.position.set(c.x, 0.4, c.z)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.color)
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [chairs])

  const screenTex = useLoader(THREE.TextureLoader, '/img/screen-graduates.jpg')
  useMemo(() => {
    screenTex.colorSpace = THREE.SRGBColorSpace
  }, [screenTex])
  const sideTex = useMemo(ceremonyTexture, [])

  const mine = zones.find((z) => z.name === myZone)

  return (
    <group onClick={(event) => {
      if (event.delta > 6 || !useStore.getState().profile) return
      event.stopPropagation()
      useStadiumView.getState().show()
    }}>
      <primitive object={scene} />
      <instancedMesh ref={chairRef} args={[chairGeo, undefined, chairs.length]} castShadow={false} receiveShadow={!lowQuality}>
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>

      {/* LED screens, faithful to the batch 55 photo: one wide centre screen with graduates, two side screens */}
      <mesh position={[-54.33, 5.7, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[13.4, 8.6]} />
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
      {[12.8, -12.8].map((z) => (
        <mesh key={z} position={[-54.33, 5.7, z]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[8.6, 8.2]} />
          <meshBasicMaterial map={sideTex} toneMapped={false} />
        </mesh>
      ))}
      {/* field screens along both long sides (6 per side) */}
      {[-12, -1, 10, 21, 32, 43].flatMap((x) => [
        <mesh key={`s${x}`} position={[x, 1.8, 32.65]} rotation-y={Math.PI}>
          <planeGeometry args={[3.1, 3.2]} />
          <meshBasicMaterial map={sideTex} toneMapped={false} />
        </mesh>,
        <mesh key={`n${x}`} position={[x, 1.8, -32.65]}>
          <planeGeometry args={[3.1, 3.2]} />
          <meshBasicMaterial map={sideTex} toneMapped={false} />
        </mesh>,
      ])}
      {/* green banner faces on the pylons (KFUPM green, as in the photo) */}
      {[19.2, -19.2].map((z) => (
        <mesh key={z} position={[-54.15, 5.3, z]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[1.3, 10.2]} />
          <meshStandardMaterial color={BRAND.green} emissive={BRAND.green} emissiveIntensity={0.25} />
        </mesh>
      ))}

      <GateMouths />
      {mine && <ZoneHighlight box={mine.box} />}
    </group>
  )
}

/**
 * Dark tunnel mouths on the stands where the graduate walks through them (East Gate 3 tunnel and
 * the two graduate exits), so the doorway reads as an opening and the walk is visibly continuous.
 */
function GateMouths() {
  const items: { p: [number, number, number]; ry: number; w: number }[] = [
    { p: [48, 1.6, 53.15], ry: 0, w: 4.6 }, // East Gate 3, outer face
    { p: [86.15, 1.6, 28], ry: Math.PI / 2, w: 3.6 }, // female exit, outer
    { p: [-86.15, 1.6, 30.7], ry: -Math.PI / 2, w: 3.6 }, // male exit, outer
  ]
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={it.p} rotation-y={it.ry}>
          <mesh material={M.recess}>
            <planeGeometry args={[it.w, it.p[1] * 2]} />
          </mesh>
          <mesh position={[0, it.p[1] + 0.25, 0.02]} material={M.turquoise}>
            <boxGeometry args={[it.w + 0.8, 0.5, 0.1]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** Pulsing outline + light beacon on the graduate's own seating zone. */
function ZoneHighlight({ box }: { box: THREE.Box3 }) {
  const ref = useRef<THREE.Group>(null)
  const beam = useRef<THREE.MeshBasicMaterial>(null)
  const reduced = useStore((s) => s.settings.motion === 'reduce')
  const w = box.max.x - box.min.x
  const d = box.max.z - box.min.z
  const cx = (box.max.x + box.min.x) / 2
  const cz = (box.max.z + box.min.z) / 2
  useFrame(({ clock }) => {
    if (!ref.current || !beam.current) return
    const k = reduced ? 0.6 : 0.45 + 0.35 * Math.sin(clock.elapsedTime * 2.4)
    beam.current.opacity = 0.18 + 0.2 * k
  })
  const t = 0.25
  return (
    <group ref={ref} position={[cx, 0.42, cz]}>
      {[
        [0, -d / 2, w + t, t],
        [0, d / 2, w + t, t],
        [-w / 2, 0, t, d],
        [w / 2, 0, t, d],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.02, z]}>
          <boxGeometry args={[sx, 0.08, sz]} />
          <meshBasicMaterial color={BRAND.yellow} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[0, 7, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 14, 16, 1, true]} />
        <meshBasicMaterial ref={beam} color={BRAND.yellow} transparent opacity={0.3} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Simplified procedural stadium used if the GLB cannot be loaded. */
function FallbackStadium() {
  const standsGeo = useMemo(() => {
    const rr = (w: number, d: number, r: number) => {
      const s = new THREE.Shape()
      s.moveTo(-w + r, -d)
      s.lineTo(w - r, -d)
      s.quadraticCurveTo(w, -d, w, -d + r)
      s.lineTo(w, d - r)
      s.quadraticCurveTo(w, d, w - r, d)
      s.lineTo(-w + r, d)
      s.quadraticCurveTo(-w, d, -w, d - r)
      s.lineTo(-w, -d + r)
      s.quadraticCurveTo(-w, -d, -w + r, -d)
      return s
    }
    const outer = rr(86, 53, 16)
    const inner = rr(74, 41, 12)
    outer.holes.push(new THREE.Path(inner.getPoints(24)))
    const g = new THREE.ExtrudeGeometry(outer, { depth: 6.9, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    return g
  }, [])
  return (
    <group>
      <mesh geometry={standsGeo} material={M.concreteLight} castShadow receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.05, 0]}>
        <planeGeometry args={[144, 78]} />
        <meshStandardMaterial color="#B5583D" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.1, 0]}>
        <planeGeometry args={[130, 64]} />
        <meshStandardMaterial color="#4E8F48" />
      </mesh>
      <mesh position={[-53.2, 0.65, 0]} material={M.recess}>
        <boxGeometry args={[8, 1.3, 36.8]} />
      </mesh>
    </group>
  )
}

class GlbBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err: unknown) {
    console.warn('[GradMate] stadium GLB failed, using simplified stadium', err)
    useStore.getState().setStadiumFallback(true)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function Stadium({ lowQuality }: { lowQuality: boolean }) {
  return (
    <GlbBoundary fallback={<FallbackStadium />}>
      <Suspense fallback={<FallbackStadium />}>
        <StadiumModel lowQuality={lowQuality} />
      </Suspense>
    </GlbBoundary>
  )
}
