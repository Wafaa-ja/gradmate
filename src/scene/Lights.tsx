import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { walker } from '../nav/navigator'

/**
 * Warm Eastern-Province afternoon light. One shadow-casting sun whose small shadow frustum
 * follows the graduate (selective shadows: only what is near the character pays for them).
 */
export function Lights({ shadows }: { shadows: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    if (sun.current) scene.add(sun.current.target)
  }, [scene])
  useFrame(() => {
    const l = sun.current
    if (!l) return
    // snap to a 4 m grid so shadow texels don't shimmer while walking
    const x = Math.round(walker.state.x / 4) * 4
    const z = Math.round(walker.state.z / 4) * 4
    l.position.set(x + 60, 110, z + 45)
    l.target.position.set(x, 0, z)
    l.target.updateMatrixWorld()
  })
  return (
    <>
      <hemisphereLight args={['#EAF4F7', '#C9B48E', 1.35]} />
      <directionalLight
        ref={sun}
        color="#FFF1DA"
        intensity={2.4}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-camera-near={10}
        shadow-camera-far={320}
      />
    </>
  )
}
