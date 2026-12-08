import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { DAY_LINES, DAY_PLACES, DAY_ROUTES, DROP_OFF, routeFor } from '../data/ceremonyDay'
import { useStore } from '../state/store'
import { useReducedMotion } from '../logic/useMotionPref'

type P3 = [number, number, number]

/**
 * Ceremony-day transport on the campus map (from the team's transport map):
 * the graduate's own bus line in its map colour with its stop and the Building 60 drop-off,
 * and the other graduate lines faintly behind it. During the "live my day" run-through the
 * graduate's line flows in the direction of travel.
 */
export function DayRoutes() {
  const profile = useStore((s) => s.profile)
  const dayActive = useStore((s) => s.day !== null)
  const reduced = useReducedMotion()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const flow = useRef<any>(null)

  const mine = profile ? routeFor(profile.gender, profile.resident) : null
  const lines = useMemo(
    () =>
      DAY_ROUTES.map((r) => ({
        id: r.line,
        color: DAY_LINES[r.line].color,
        pts: DAY_LINES[r.line].points.map((p) => [p.x, 0.45, p.z] as P3),
      })),
    [],
  )

  useFrame((_, dt) => {
    if (flow.current?.material && !reduced && dayActive) flow.current.material.dashOffset -= dt * 10
  })

  if (!mine) return null
  const own = lines.find((l) => l.id === mine.line)!
  const others = lines.filter((l) => l.id !== mine.line && DAY_LINES[l.id].color !== own.color)
  const drop = DAY_PLACES[DROP_OFF]

  return (
    <group>
      {others.map((l) => (
        <Line key={l.id} points={l.pts} color={l.color} lineWidth={3} transparent opacity={0.28} depthWrite={false} renderOrder={3} />
      ))}
      <Line points={own.pts} color="#0B3236" lineWidth={dayActive ? 12 : 9} transparent opacity={0.55} depthWrite={false} renderOrder={4} />
      <Line
        ref={flow}
        points={own.pts}
        color={own.color}
        lineWidth={dayActive ? 7 : 5}
        dashed={dayActive}
        dashSize={6}
        gapSize={2.5}
        transparent
        opacity={0.95}
        depthWrite={false}
        renderOrder={5}
      />
      {/* a shelter at every stop of the day, in its line's colour, and at the Building 60 drop-off */}
      {DAY_ROUTES.map((r) => {
        const p = DAY_PLACES[r.board]
        return <BusStop key={r.board} x={p.x} z={p.z} color={DAY_LINES[r.line].color} />
      })}
      <BusStop x={drop.x + 6} z={drop.z - 4} color={own.color} />
    </group>
  )
}

/** A bus stop: shelter roof, back panel and a sign in the line colour. */
function BusStop({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 3.4, 0]} castShadow>
        <boxGeometry args={[6, 0.25, 2.4]} />
        <meshStandardMaterial color="#F4F2EC" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.7, -1.1]}>
        <boxGeometry args={[6, 3.2, 0.12]} />
        <meshStandardMaterial color="#9FC3C7" roughness={0.2} transparent opacity={0.6} />
      </mesh>
      {[-2.9, 2.9].map((px) => (
        <mesh key={px} position={[px, 1.7, -1.1]}>
          <boxGeometry args={[0.18, 3.4, 0.18]} />
          <meshStandardMaterial color="#5A6468" />
        </mesh>
      ))}
      <mesh position={[3.8, 2.4, 0.8]}>
        <cylinderGeometry args={[0.09, 0.09, 4.8, 8]} />
        <meshStandardMaterial color="#5A6468" />
      </mesh>
      <mesh position={[3.8, 4.4, 0.8]}>
        <boxGeometry args={[1.3, 1.3, 0.12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </mesh>
    </group>
  )
}
