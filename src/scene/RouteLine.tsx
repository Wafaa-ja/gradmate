import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { walker } from '../nav/navigator'
import { useReducedMotion } from '../logic/useMotionPref'
import { BRAND } from './materials'

type P3 = [number, number, number]

/**
 * The remaining route, drawn just above the ground, trimmed behind the graduate every ~1.5 m
 * walked (not every frame), with a flowing dash showing the direction of travel.
 */
export function RouteLine() {
  const [pts, setPts] = useState<P3[] | null>(null)
  const reduced = useReducedMotion()
  const acc = useRef(0)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const line = useRef<any>(null)
  const pin = useRef<THREE.Group>(null)

  const refresh = () => {
    const r = walker.remainingPoints(300)
    setPts(r.length >= 2 ? r.map((p) => [p.x, p.y + 0.35, p.z] as P3) : null)
  }
  useEffect(() => {
    refresh()
    const off = walker.subscribe(refresh)
    return () => {
      off()
    }
  }, [])

  useFrame((state, dt) => {
    // trim behind the graduate every ~1.5 m walked (distance-based: stays tight at any speed)
    if (walker.moving) {
      acc.current += walker.state.v * dt
      if (acc.current > 1.5) {
        acc.current = 0
        refresh()
      }
    }
    if (line.current?.material && !reduced) line.current.material.dashOffset -= dt * 6
    if (pin.current && !reduced) pin.current.position.y = 3.5 + Math.sin(state.clock.elapsedTime * 3) * 0.6
  })

  if (!pts) return null
  const end = pts[pts.length - 1]
  return (
    <group>
      {/* dark casing + bright dashed core: readable on sand, asphalt, grass and the turquoise lanes */}
      <Line points={pts} color="#0B3236" lineWidth={13} transparent opacity={0.72} depthWrite={false} renderOrder={5} />
      <Line ref={line} points={pts} color={BRAND.yellow} lineWidth={7} transparent opacity={1} dashed dashSize={3.2} gapSize={1.4} depthWrite={false} renderOrder={6} />
      <group position={[end[0], end[1] - 0.35, end[2]]}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.1}>
          <ringGeometry args={[1.6, 2.4, 40]} />
          <meshBasicMaterial color={BRAND.yellow} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
        <group ref={pin} position-y={3.5}>
          <mesh rotation-x={Math.PI}>
            <coneGeometry args={[1, 2.6, 16]} />
            <meshStandardMaterial color={BRAND.yellow} emissive={BRAND.yellow} emissiveIntensity={0.35} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
