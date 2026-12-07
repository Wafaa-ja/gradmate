import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { EDGES, LOTS, NODES, ROADS, insideStadium } from '../data/campus'
import { M } from './materials'

const tmp = new THREE.Object3D()

function setInstances(mesh: THREE.InstancedMesh | null, items: { x: number; y: number; z: number; ry?: number; sx?: number; sy?: number; sz?: number }[]) {
  if (!mesh) return
  items.forEach((it, i) => {
    tmp.position.set(it.x, it.y, it.z)
    tmp.rotation.set(0, it.ry ?? 0, 0)
    tmp.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1)
    tmp.updateMatrix()
    mesh.setMatrixAt(i, tmp.matrix)
  })
  mesh.count = items.length
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}

/** Flat ribbon geometry along a list of segments (merged into one draw call). */
function ribbons(segs: [number, number, number, number][], width: number, y: number): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  for (const [x1, z1, x2, z2] of segs) {
    const L = Math.hypot(x2 - x1, z2 - z1)
    if (L < 0.01) continue
    const nx = (-(z2 - z1) / L) * (width / 2)
    const nz = ((x2 - x1) / L) * (width / 2)
    const ex = ((x2 - x1) / L) * (width / 2)
    const ez = ((z2 - z1) / L) * (width / 2)
    const b = pos.length / 3
    // extend by half width at both ends so joints overlap cleanly
    pos.push(x1 - ex + nx, y, z1 - ez + nz, x1 - ex - nx, y, z1 - ez - nz, x2 + ex - nx, y, z2 + ez - nz, x2 + ex + nx, y, z2 + ez + nz)
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// campus walkways = network edges outside the stadium (inside, the GLB already has lanes)
const WALK_SEGS: [number, number, number, number][] = []
for (const [a, b] of EDGES) {
  const A = NODES[a]
  const B = NODES[b]
  if (insideStadium(A.x, A.z) && insideStadium(B.x, B.z)) continue
  if (Math.abs(A.x) < 90 && Math.abs(A.z) < 57 && Math.abs(B.x) < 90 && Math.abs(B.z) < 57) continue
  WALK_SEGS.push([A.x, A.z, B.x, B.z])
}

function distToSeg(px: number, pz: number, [x1, z1, x2, z2]: [number, number, number, number]) {
  const dx = x2 - x1
  const dz = z2 - z1
  const L2 = dx * dx + dz * dz || 1
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / L2))
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz))
}

export function Ground({ lowQuality }: { lowQuality: boolean }) {
  const walkGeo = useMemo(() => ribbons(WALK_SEGS, 4, 0.04), [])
  const roadGeo = useMemo(() => ribbons(ROADS, 11, 0.02), [])

  const dashes = useMemo(() => {
    const out: { x: number; y: number; z: number; ry: number }[] = []
    for (const [x1, z1, x2, z2] of ROADS) {
      const L = Math.hypot(x2 - x1, z2 - z1)
      const ry = Math.atan2(x2 - x1, z2 - z1)
      for (let d = 6; d < L - 6; d += 9) out.push({ x: x1 + ((x2 - x1) * d) / L, y: 0.06, z: z1 + ((z2 - z1) * d) / L, ry })
    }
    return out
  }, [])

  const stalls = useMemo(() => {
    const out: { x: number; y: number; z: number; ry: number }[] = []
    for (const l of LOTS) {
      for (const row of [-1, 1]) {
        for (let x = l.x - l.w / 2 + 3; x < l.x + l.w / 2 - 2; x += 2.8) {
          out.push({ x, y: 0.06, z: l.z + row * (l.d / 4), ry: 0 })
        }
      }
    }
    return out
  }, [])

  const palms = useMemo(() => {
    const out: { x: number; y: number; z: number; ry: number; sy: number }[] = []
    let k = 0
    for (const [x1, z1, x2, z2] of ROADS) {
      const L = Math.hypot(x2 - x1, z2 - z1)
      const nx = -(z2 - z1) / L
      const nz = (x2 - x1) / L
      for (let d = 10; d < L - 10; d += 22) {
        for (const side of [-1, 1]) {
          const x = x1 + ((x2 - x1) * d) / L + nx * 9.5 * side
          const z = z1 + ((z2 - z1) * d) / L + nz * 9.5 * side
          // keep palms off walkway spurs, lots and buildings
          if (LOTS.some((l) => Math.abs(x - l.x) < l.w / 2 + 3 && Math.abs(z - l.z) < l.d / 2 + 3)) continue
          if (WALK_SEGS.some((sg) => distToSeg(x, z, sg) < 5)) continue
          if (ROADS.some((sg) => distToSeg(x, z, sg) < 7.5)) continue
          if (insideStadium(x * 0.9, z * 0.9)) continue
          out.push({ x, y: 0, z, ry: (k++ * 1.7) % 6.28, sy: 0.85 + ((k * 37) % 30) / 100 })
        }
      }
    }
    // palms around the stadium plaza corners
    for (const [x, z] of [[-96, -60], [96, -60], [-96, 60], [104, 70], [-104, 70], [-110, -70], [110, -70]]) {
      if (!WALK_SEGS.some((sg) => distToSeg(x, z, sg) < 5)) out.push({ x, y: 0, z, ry: x, sy: 1 })
    }
    return lowQuality ? out.filter((_, i) => i % 2 === 0) : out
  }, [lowQuality])

  const dashRef = useRef<THREE.InstancedMesh>(null)
  const stallRef = useRef<THREE.InstancedMesh>(null)
  const trunkRef = useRef<THREE.InstancedMesh>(null)
  const crownRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    setInstances(dashRef.current, dashes)
    setInstances(stallRef.current, stalls)
    setInstances(trunkRef.current, palms)
    setInstances(crownRef.current, palms.map((p) => ({ ...p, y: 7 * p.sy, sy: 1 })))
  }, [dashes, stalls, palms])

  const trunkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.28, 0.45, 7, 6)
    g.translate(0, 3.5, 0)
    return g
  }, [])
  const crownGeo = useMemo(() => {
    // fronds: a flattened, faceted star of cones
    const g = new THREE.ConeGeometry(3, 1.8, 7, 1)
    g.rotateX(Math.PI)
    g.translate(0, 0.4, 0)
    return g
  }, [])

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.ground}>
        <planeGeometry args={[1400, 1200]} />
      </mesh>
      {/* green belts from the gates map (west and north of the stadium) */}
      <mesh rotation-x={-Math.PI / 2} position={[-125, 0.01, -10]} material={M.grass} receiveShadow>
        <planeGeometry args={[30, 150]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[10, 0.01, -95]} material={M.grass} receiveShadow>
        <planeGeometry args={[160, 26]} />
      </mesh>
      <mesh geometry={roadGeo} material={M.road} receiveShadow />
      <mesh geometry={walkGeo} material={M.paving} receiveShadow />
      {LOTS.map((l) => (
        <mesh key={l.id} rotation-x={-Math.PI / 2} position={[l.x, 0.03, l.z]} material={M.lot} receiveShadow>
          <planeGeometry args={[l.w, l.d]} />
        </mesh>
      ))}
      <instancedMesh ref={dashRef} args={[undefined, undefined, dashes.length]} material={M.paint}>
        <boxGeometry args={[0.3, 0.02, 3.2]} />
      </instancedMesh>
      <instancedMesh ref={stallRef} args={[undefined, undefined, stalls.length]} material={M.paint}>
        <boxGeometry args={[0.18, 0.02, 5]} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[trunkGeo, M.trunk, palms.length]} castShadow={!lowQuality} />
      <instancedMesh ref={crownRef} args={[crownGeo, M.palm, palms.length]} castShadow={!lowQuality} />
    </group>
  )
}
