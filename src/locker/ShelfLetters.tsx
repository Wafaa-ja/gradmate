import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { LetterStyle } from '../logic/letters'

/** Received letters as envelopes standing on the locker's top shelf, the newest in front. */
const W = 0.17
const H = 0.108
const SHOWN = 4

const PAPER: Record<LetterStyle, [paper: string, line: string]> = {
  turquoise: ['#1B8A94', '#F6D48D'],
  beige: ['#ECE0C7', '#7A5C3E'],
  green: ['#12A06F', '#F6E3B4'],
  night: ['#173C42', '#F0BA4F'],
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const tex = new THREE.CanvasTexture(el)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** The front of an envelope: border, flap and a wax seal. */
function envelopeTexture(style: LetterStyle) {
  const [paper, line] = PAPER[style]
  return canvasTexture(340, 216, (c) => {
    c.fillStyle = paper
    c.fillRect(0, 0, 340, 216)
    c.strokeStyle = line
    c.lineWidth = 5
    c.strokeRect(7, 7, 326, 202)
    c.beginPath()
    c.moveTo(8, 10)
    c.lineTo(170, 124)
    c.lineTo(332, 10)
    c.stroke()
    c.fillStyle = line
    c.beginPath()
    c.arc(170, 124, 22, 0, Math.PI * 2)
    c.fill()
  })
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

function EnvelopeFace({ style, index }: { style: LetterStyle | null; index: number }) {
  const map = useMemo(() => envelopeTexture(style ?? 'beige'), [style])
  useEffect(() => () => map.dispose(), [map])
  // each one behind peeks out above and to the side of the one in front
  const side = index % 2 ? -1 : 1
  return (
    <mesh position={[index * side * 0.008, H / 2 + index * 0.011, -index * 0.012]} rotation-z={index * side * 0.035} castShadow>
      <boxGeometry args={[W, H, 0.004]} />
      <meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.18} roughness={0.8} transparent={!style} opacity={style ? 1 : 0.55} />
    </mesh>
  )
}

export function ShelfLetters({ letters, onOpen, ...props }: { letters: { id: string; style: LetterStyle }[]; onOpen: () => void; position: [number, number, number] }) {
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
      {/* a faint envelope when there are none yet, like the other items not collected */}
      {count ? letters.slice(0, SHOWN).map((l, i) => <EnvelopeFace key={l.id} style={l.style} index={i} />) : <EnvelopeFace style={null} index={0} />}
      {badge && (
        <mesh position={[W / 2 - 0.004, H + 0.002, 0.012]}>
          <planeGeometry args={[0.05, 0.05]} />
          <meshBasicMaterial map={badge} transparent toneMapped={false} />
        </mesh>
      )}
      {/* a larger invisible target for fingers */}
      <mesh position={[0, H / 2 + 0.02, 0.01]}>
        <boxGeometry args={[W + 0.06, H + 0.08, 0.04]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
