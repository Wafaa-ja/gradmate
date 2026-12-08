import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { walker } from '../nav/navigator'
import { useStore } from '../state/store'
import { useReducedMotion } from '../logic/useMotionPref'
import { BRAND, shadowBlob } from './materials'
import { COLLEGE_KEY, createKFUPMGraduate, disposeGraduate } from './kfupmGraduate'

/**
 * The player marker: the KFUPM graduate from createKFUPMGraduate(), rebuilt whenever the signed-in
 * graduate's gender or college changes (male: thobe, ghutra, igal, bisht with college-satin sleeves;
 * female: abaya, hijab, college-satin V collar, mortarboard). Drawn at ×3.4 so it reads from the
 * campus camera.
 */
export const CHARACTER_SCALE = 3.4
/** world-space ring/shadow sizes grow with the figure */
const K = CHARACTER_SCALE / 2.2
/** the builder's figure is ~1.36 units tall; this brings it to the old marker's height */
const FIT = 1.4

/**
 * The graduates: the team's textured models (Tripo, from the figurine sheets). Each is one static
 * mesh, 1.9 units tall, centred on the origin, facing +z. Textures cut to 1024 px for the web.
 * The procedural figure (createKFUPMGraduate) shows while a model loads.
 */
const MODEL_URL = {
  male: '/models/characters/graduate-male.glb',
  female: '/models/characters/graduate-female.glb',
} as const
useGLTF.preload(MODEL_URL.male)
useGLTF.preload(MODEL_URL.female)

function GraduateModel({ gender }: { gender: 'male' | 'female' }) {
  const { scene } = useGLTF(MODEL_URL[gender])
  const model = useMemo(() => {
    const m = scene.clone(true)
    m.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.renderOrder = 200
      const mat = mesh.material as THREE.MeshStandardMaterial
      // the export marks it fully metallic; with no environment map that renders near black
      mat.metalness = 0
      mat.roughness = 0.8
      mat.metalnessMap = null
      mat.needsUpdate = true
    })
    return m
  }, [scene])
  // feet on the ground (+0.03 lifts the model's base disc off the ground so it never z-fights)
  return <primitive object={model} position-y={0.95 * 0.98 + 0.03} scale={0.98} />
}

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
  const ring = useRef<THREE.Mesh>(null)
  const phase = useRef(0)
  const reduced = useReducedMotion()
  const profile = useStore((s) => s.profile)
  const gender = profile?.gender === 'female' ? 'female' : 'male'
  const college = profile ? COLLEGE_KEY[profile.college] : 'computing'
  const blob = useMemo(() => shadowBlob(), [])

  const figure = useMemo(() => {
    const g = createKFUPMGraduate(THREE, { gender, college, ring: false, scale: FIT })
    g.traverse((o) => {
      o.renderOrder = 200
    })
    return g
  }, [gender, college])
  useEffect(() => () => disposeGraduate(figure), [figure])
  const arms = useRef<{ l?: THREE.Object3D; r?: THREE.Object3D }>({})
  useLayoutEffect(() => {
    arms.current = { l: figure.getObjectByName('arm-l'), r: figure.getObjectByName('arm-r') }
  }, [figure])

  useFrame((state, delta) => {
    // the ONE movement update per frame (mounted before the camera rig, so the camera follows
    // this frame's position)
    walker.update(delta)
    const st = walker.state
    const g = root.current
    if (!g) return
    g.position.set(st.x, st.y, st.z)
    g.rotation.y = st.yaw

    const speed = st.v
    const stride = Math.min(1, speed / 8)
    if (!reduced) phase.current += Math.min(delta, 0.05) * (2.2 + Math.min(speed, 26) * 0.36)
    const p = phase.current
    const swing = Math.sin(p) * 0.55 * stride
    if (arms.current.l) arms.current.l.rotation.x = swing
    if (arms.current.r) arms.current.r.rotation.x = -swing
    if (body.current) {
      const breathe = reduced ? 0 : Math.sin(state.clock.elapsedTime * 1.6) * 0.006
      body.current.position.y = Math.abs(Math.cos(p)) * 0.035 * stride + breathe
      body.current.rotation.x = 0.06 * stride // lean into the walk
    }
    if (ring.current && !reduced) {
      const k = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.06
      ring.current.scale.set(k, k, k)
    }
  })

  return (
    <group ref={root}>
      {/* contact shadow + position ring (world scale, under the scaled figure) */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.06} renderOrder={1}>
        <planeGeometry args={[2.6 * K, 2.6 * K]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.08}>
        <ringGeometry args={[1.25 * K, 1.55 * K, 48]} />
        <meshBasicMaterial color={BRAND.yellow} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </mesh>

      <group scale={CHARACTER_SCALE}>
        <group ref={body}>
          <Suspense fallback={<primitive object={figure} />}>
            <GraduateModel gender={gender} />
          </Suspense>
        </group>
        {/* x-ray silhouette: visible only through occluders */}
        <mesh material={xray} position-y={0.95} renderOrder={100}>
          <capsuleGeometry args={[0.27, 1.25, 4, 10]} />
        </mesh>
      </group>
    </group>
  )
}
