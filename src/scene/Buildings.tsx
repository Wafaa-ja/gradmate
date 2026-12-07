import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BUILDINGS, HILL_BLOCKS, TOWER, type BuildingDef } from '../data/campus'
import { M } from './materials'

/**
 * Reusable KFUPM academic building module.
 * The campus vocabulary (from campus photos): warm beige precast concrete, a deep shaded
 * arcade of tall arches along the entrance side, narrow vertical fins shading recessed dark
 * glazing on the other sides, and a plain parapet. Footprints/heights are approximate.
 */

const FLOOR_H = 4.2

/** One extruded arcade screen: a wall panel with `n` round-headed openings. Built once per size. */
function arcadeGeometry(width: number, height: number, n: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(width / 2, 0)
  s.lineTo(width / 2, height)
  s.lineTo(-width / 2, height)
  s.closePath()
  const bay = width / n
  const ow = bay * 0.68
  const oh = height * 0.78 - ow / 2
  for (let i = 0; i < n; i++) {
    const cx = -width / 2 + bay * (i + 0.5)
    const h = new THREE.Path()
    h.moveTo(cx - ow / 2, 0.001)
    h.lineTo(cx + ow / 2, 0.001)
    h.lineTo(cx + ow / 2, oh)
    h.absarc(cx, oh, ow / 2, 0, Math.PI, false)
    h.lineTo(cx - ow / 2, 0.001)
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false, curveSegments: 8 })
  g.translate(0, 0, -0.55)
  return g
}

/** Rotation that turns the module's local front (+z) to the building's front side. */
const FRONT_YAW: Record<BuildingDef['front'], number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }

function KfupmBuilding({ b, lowQuality }: { b: BuildingDef; lowQuality: boolean }) {
  // local frame: front faces +z, so the facade width is along x
  const yaw = FRONT_YAW[b.front]
  const sideways = b.front === 'e' || b.front === 'w'
  const fw = sideways ? b.d : b.w // facade width
  const fd = sideways ? b.w : b.d // depth
  const arcH = Math.min(b.h - 1.5, FLOOR_H * 2)
  const bays = Math.max(4, Math.round(fw / 7))
  const arcade = useMemo(() => arcadeGeometry(fw + 2, arcH, bays), [fw, arcH, bays])

  return (
    <group position={[b.x, 0, b.z]} rotation-y={yaw}>
      {/* main mass, set back behind the arcade */}
      <mesh position={[0, b.h / 2, -2]} material={M.concrete} castShadow={!lowQuality} receiveShadow>
        <boxGeometry args={[fw, b.h, fd - 4]} />
      </mesh>
      {/* parapet */}
      <mesh position={[0, b.h + 0.45, -2]} material={M.concreteLight} castShadow={!lowQuality}>
        <boxGeometry args={[fw + 0.6, 0.9, fd - 3.4]} />
      </mesh>
      {/* recessed glazing bands per floor on all sides (dark), fins stand in front */}
      {Array.from({ length: b.floors }, (_, f) => (
        <group key={f} position={[0, FLOOR_H * f + 2.4, -2]}>
          <mesh material={M.glass} position={[0, 0, (fd - 4) / 2 + 0.02]}>
            <boxGeometry args={[fw - 3, 1.9, 0.05]} />
          </mesh>
          <mesh material={M.glass} position={[0, 0, -(fd - 4) / 2 - 0.02]}>
            <boxGeometry args={[fw - 3, 1.9, 0.05]} />
          </mesh>
          <mesh material={M.glass} position={[fw / 2 + 0.02, 0, 0]}>
            <boxGeometry args={[0.05, 1.9, fd - 7]} />
          </mesh>
          <mesh material={M.glass} position={[-fw / 2 - 0.02, 0, 0]}>
            <boxGeometry args={[0.05, 1.9, fd - 7]} />
          </mesh>
        </group>
      ))}
      {/* deep arcade on the entrance side (the shaded walkway reads as dark) */}
      <mesh geometry={arcade} position={[0, 0, fd / 2 - 0.6]} material={M.concreteLight} castShadow={!lowQuality} receiveShadow />
      <mesh position={[0, arcH + 0.25, fd / 2 - 2.2]} material={M.concreteLight}>
        <boxGeometry args={[fw + 2, 0.5, 3.4]} />
      </mesh>
      <mesh position={[0, arcH / 2, fd / 2 - 3.9]} material={M.recess}>
        <boxGeometry args={[fw - 1, arcH, 0.1]} />
      </mesh>
      {/* entrance: turquoise canopy over the central bay */}
      <mesh position={[0, 3.3, fd / 2 + 1.2]} material={M.turquoise} castShadow={!lowQuality}>
        <boxGeometry args={[7, 0.35, 3]} />
      </mesh>
    </group>
  )
}

/** Vertical fin transforms for one building (shared instanced fin mesh). */
function finMatrices(b: BuildingDef, lift = 0): THREE.Matrix4[] {
  const yaw = FRONT_YAW[b.front]
  const sideways = b.front === 'e' || b.front === 'w'
  const fw = sideways ? b.d : b.w
  const fd = sideways ? b.w : b.d
  const base = new THREE.Matrix4().makeRotationY(yaw).setPosition(b.x, lift, b.z)
  const o = new THREE.Object3D()
  const out: THREE.Matrix4[] = []
  const add = (x: number, z: number, ry: number) => {
    o.position.set(x, b.h / 2, z)
    o.rotation.set(0, ry, 0)
    o.scale.set(1, b.h - 1, 1)
    o.updateMatrix()
    out.push(base.clone().multiply(o.matrix))
  }
  const back = -2 - (fd - 4) / 2 - 0.35
  for (let x = -fw / 2 + 2; x <= fw / 2 - 2; x += 2.4) add(x, back, 0)
  for (let z = back + 2.5; z <= -2 + (fd - 4) / 2 - 1; z += 2.4) {
    add(fw / 2 + 0.35, z, Math.PI / 2)
    add(-fw / 2 - 0.35, z, Math.PI / 2)
  }
  return out
}

/** KFUPM water tower silhouette (lathe), on the academic hill behind the stage. Position approximate. */
function Tower() {
  const geo = useMemo(() => {
    const pts = [
      [0, 0],
      [5.5, 0],
      [4.2, 2],
      [3.2, 10],
      [2.6, 40],
      [2.8, 52],
      [6, 56],
      [11, 59],
      [12.5, 61],
      [12.2, 63],
      [7, 66],
      [3, 68],
      [1.2, 74],
      [0.4, 86],
      [0, 88],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    return new THREE.LatheGeometry(pts, 28)
  }, [])
  return <mesh geometry={geo} position={[TOWER.x, 14, TOWER.z]} material={M.tower} castShadow />
}

export function Buildings({ lowQuality }: { lowQuality: boolean }) {
  const fins = useMemo(() => [...BUILDINGS.flatMap((b) => finMatrices(b)), ...HILL_BLOCKS.flatMap((b) => finMatrices(b, 14))], [])
  const finRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = finRef.current
    if (!m) return
    fins.forEach((f, i) => m.setMatrixAt(i, f))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [fins])

  return (
    <group>
      {BUILDINGS.map((b) => (
        <KfupmBuilding key={b.id} b={b} lowQuality={lowQuality} />
      ))}
      {/* academic hill: a raised plateau west of the stadium with the hill buildings on top */}
      <mesh position={[-350, 7, 5]} scale={[1, 1, 1.25]} material={M.hill} receiveShadow>
        <cylinderGeometry args={[105, 135, 14, 24]} />
      </mesh>
      <group position={[0, 14, 0]}>
        {HILL_BLOCKS.map((b) => (
          <KfupmBuilding key={b.id} b={b} lowQuality={lowQuality} />
        ))}
      </group>
      <Tower />
      <instancedMesh ref={finRef} args={[undefined, undefined, fins.length]} material={M.concreteLight} castShadow={!lowQuality}>
        <boxGeometry args={[0.35, 1, 0.7]} />
      </instancedMesh>
    </group>
  )
}
