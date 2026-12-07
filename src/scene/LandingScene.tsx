import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { Stadium } from './Stadium'

const GLB_URL = '/models/kfupm_stadium_web.glb'

/**
 * Landing backdrop: only the stadium, in warm late-afternoon light, with a slow camera orbit.
 * Deliberately light (no campus buildings, no character, no shadows) so the sign-in form stays
 * responsive while it builds. The full map scene is built only after sign-in.
 */
export function LandingScene({ onReady, still }: { onReady: () => void; still: boolean }) {
  return (
    <Canvas
      className="landing__canvas"
      dpr={[1, Math.min(window.devicePixelRatio || 1, 1.5)]}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 38, near: 1, far: 1600, position: [170, 70, 120] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.1
      }}
      aria-hidden="true"
    >
      <color attach="background" args={['#F2DDBA']} />
      <fog attach="fog" args={['#F2DDBA', 260, 900]} />
      <hemisphereLight args={['#FFE9C7', '#B89A6E', 1.25]} />
      <directionalLight color="#FFC98A" intensity={2.6} position={[-140, 60, 90]} />
      <directionalLight color="#BFD9E6" intensity={0.5} position={[120, 80, -80]} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05}>
        <planeGeometry args={[1600, 1600]} />
        <meshStandardMaterial color="#D8C39C" roughness={1} />
      </mesh>
      <Stadium lowQuality />
      <Orbit still={still} />
      <Suspense fallback={null}>
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}

/** Resolves once the stadium model is loaded, then waits one frame so it is on screen. */
function Ready({ onReady }: { onReady: () => void }) {
  useGLTF(GLB_URL)
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady))
    return () => cancelAnimationFrame(id)
  }, [onReady])
  return null
}

/** Slow orbit around the stage end; wider on portrait screens so the whole stadium fits. */
function Orbit({ still }: { still: boolean }) {
  const angle = useRef(0.75)
  useFrame(({ camera, size }, dt) => {
    if (!still) angle.current += Math.min(dt, 0.05) * 0.05
    const portrait = size.width < size.height
    const r = portrait ? 235 : 205
    const h = portrait ? 120 : 88
    camera.position.set(Math.cos(angle.current) * r, h, Math.sin(angle.current) * r)
    camera.lookAt(-6, 0, 0)
  })
  return null
}
