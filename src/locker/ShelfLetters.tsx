import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/**
 * Letters on the locker's top shelf: a loose pile of airmail envelopes. The pile is the same
 * whatever has arrived; the badge counts the letters. Its back is propped up a little, because the
 * camera is below this shelf and a flat pile would only show its edge.
 */
const W = 0.25
const D = 0.12
const T = 0.0072 // one envelope
const TILT = 0.3

const RED = '#C8362F'
const BLUE = '#2F3F8F'

/** Bottom to top: paper colour, airmail border, size and how far it is knocked out of line. */
const PILE: { paper: string; air?: boolean; w: number; x: number; z: number; turn: number }[] = [
  { paper: '#A8332C', w: 0.97, x: -0.004, z: -0.004, turn: 0.01 },
  { paper: '#EFE7D6', w: 1.04, x: 0.006, z: 0, turn: -0.025 },
  { paper: '#E6D6B6', w: 1.07, x: 0.004, z: 0.002, turn: 0.035 },
  { paper: '#F3EEE2', w: 0.94, x: -0.008, z: -0.003, turn: -0.04 },
  { paper: '#C9DCEB', w: 1.02, x: 0.012, z: -0.002, turn: 0.02 },
  { paper: '#F6F1E6', w: 0.99, x: -0.006, z: 0.001, turn: -0.012 },
  { paper: '#F1E9D8', air: true, w: 0.98, x: 0.007, z: 0, turn: 0.05 },
  { paper: '#FAF6EC', air: true, w: 0.93, x: -0.012, z: 0.002, turn: -0.03 },
]

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const tex = new THREE.CanvasTexture(el)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** A row of slanted red and blue airmail dashes. */
function dashes(c: CanvasRenderingContext2D, width: number, y: number, h: number) {
  for (let x = 0, i = 0; x < width; x += 46, i++) {
    c.fillStyle = i % 2 ? BLUE : RED
    c.beginPath()
    c.moveTo(x + h * 0.6, y)
    c.lineTo(x + h * 0.6 + 26, y)
    c.lineTo(x + 26, y + h)
    c.lineTo(x, y + h)
    c.fill()
  }
}

/** The face of an envelope seen from above: stamp and address lines, with an airmail border. */
function faceTexture(paper: string, air: boolean) {
  return canvasTexture(512, 256, (c) => {
    c.fillStyle = paper
    c.fillRect(0, 0, 512, 256)
    if (air) {
      dashes(c, 512, 4, 20)
      dashes(c, 512, 232, 20)
      c.fillStyle = RED
      c.fillRect(404, 42, 66, 52)
      c.fillStyle = 'rgba(47, 63, 143, 0.55)'
      for (const [x, y, w] of [[150, 128, 220], [150, 154, 180], [150, 180, 140]]) c.fillRect(x, y, w, 5)
    }
    c.strokeStyle = 'rgba(80, 60, 30, 0.35)'
    c.lineWidth = 4
    c.strokeRect(0, 0, 512, 256)
  })
}

/** The thin front edge: paper with its shadow line, and the border showing on airmail ones. */
function edgeTexture(paper: string, air: boolean) {
  return canvasTexture(512, 24, (c) => {
    c.fillStyle = paper
    c.fillRect(0, 0, 512, 24)
    if (air) dashes(c, 512, 5, 14)
    c.fillStyle = 'rgba(60, 40, 15, 0.45)'
    c.fillRect(0, 20, 512, 4) // separates it from the one below
  })
}

const material = (map: THREE.Texture, opacity = 1) =>
  new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.9, opacity, transparent: opacity < 1 })

function Pile() {
  const { layers, flap, all } = useMemo(() => {
    const layers = PILE.map((p) => {
      const face = material(faceTexture(p.paper, !!p.air))
      const edge = material(edgeTexture(p.paper, !!p.air))
      return [edge, edge, face, face, edge, edge] // box faces: +x -x +y -y +z -z
    })
    const flap = material(edgeTexture('#F4EEDF', true))
    return { layers, flap, all: [...new Set(layers.flat()), flap] }
  }, [])
  useEffect(
    () => () =>
      all.forEach((m) => {
        m.map?.dispose()
        m.dispose()
      }),
    [all],
  )
  return (
    <>
      {PILE.map((p, i) => (
        <mesh key={i} material={layers[i]} position={[p.x, T / 2 + i * T, p.z - D / 2]} rotation-y={p.turn} castShadow receiveShadow>
          <boxGeometry args={[W * p.w, T * 0.86, D]} />
        </mesh>
      ))}
      {/* the one at the back sticking up out of the pile */}
      <mesh material={flap} position={[-0.004, PILE.length * T + 0.012, -D + 0.008]} rotation={[-0.16, 0.03, 0.015]} castShadow>
        <boxGeometry args={[W * 0.88, 0.028, 0.003]} />
      </mesh>
    </>
  )
}

function countTexture(n: number) {
  return canvasTexture(96, 96, (c) => {
    c.fillStyle = '#F0BA4F'
    c.beginPath()
    c.arc(48, 48, 46, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#12302F'
    c.font = '700 52px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(n > 99 ? '99+' : String(n), 48, 52)
  })
}

export function ShelfLetters({ letters, onOpen, ...props }: { letters: unknown[]; onOpen: () => void; position: [number, number, number] }) {
  const count = letters.length
  const badge = useMemo(() => (count ? countTexture(count) : null), [count])
  useEffect(() => () => badge?.dispose(), [badge])
  useEffect(
    () => () => {
      document.body.style.cursor = ''
    },
    [],
  )
  return (
    <group
      {...props}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 8) onOpen() // a drag that turns the camera is not a tap
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      {/* tilted about its front edge, which rests on the shelf */}
      <group position-z={D / 2} rotation-x={TILT}>
        <Pile />
      </group>
      {badge && (
        <mesh position={[W / 2 - 0.004, 0.1, D / 2]}>
          <planeGeometry args={[0.05, 0.05]} />
          <meshBasicMaterial map={badge} transparent toneMapped={false} />
        </mesh>
      )}
      {/* a larger invisible target for fingers */}
      <mesh position={[0, 0.07, 0.01]}>
        <boxGeometry args={[W + 0.06, 0.18, D]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
