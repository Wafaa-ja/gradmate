import { useMemo } from 'react'
import * as THREE from 'three'

/** [x, z, dx, dz]: a point on the procession route and the way people walk there. */
const ARROWS: [number, number, number, number][] = [
  // off the start point onto the east lane
  [47.5, 24.8, 1, -0.3],
  // north up the east lane
  [58.5, 10, 0, -1],
  [58.5, -9, 0, -1],
  [58.5, -25, 0, -1],
  // west along the north lane, through the procession gate
  [48, -34.5, -1, 0],
  [28, -34.5, -1, 0],
  [-6, -34.5, -1, 0],
  [-27, -34.5, -1, 0],
  // south past the front of the stage
  [-43.5, -21, 0, 1],
  [-43.5, -6, 0, 1],
  [-43.5, 18, 0, 1],
  // east along the south lane
  [-27, 34.5, 1, 0],
  [-6, 34.5, 1, 0],
  [18, 34.5, 1, 0],
  // out through the exit gate
  [66, 36.2, 13.5, 3],
  [79, 42, 17, 10.5],
]

/** Flat arrow pointing along +x, drawn on the ground. */
function arrowShape(): THREE.Shape {
  const s = new THREE.Shape()
  s.moveTo(2.4, 0)
  s.lineTo(0.2, 1.6)
  s.lineTo(0.2, 0.55)
  s.lineTo(-2.4, 0.55)
  s.lineTo(-2.4, -0.55)
  s.lineTo(0.2, -0.55)
  s.lineTo(0.2, -1.6)
  s.closePath()
  return s
}

/** White direction arrows on the procession lanes, as on the official route image. */
export function ProcessionArrows() {
  const geo = useMemo(() => new THREE.ShapeGeometry(arrowShape()).rotateX(-Math.PI / 2), [])
  return (
    <group>
      {ARROWS.map(([x, z, dx, dz]) => (
        <mesh key={`${x},${z}`} geometry={geo} position={[x, 0.3, z]} rotation-y={Math.atan2(-dz, dx)} renderOrder={4}>
          <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
