import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * Screen anchors: DOM elements (markers, labels) that follow 3D points.
 * The elements live in ONE ordinary React tree over the canvas (no per-marker React roots);
 * a single useFrame projects every anchor and writes a transform — no React re-render per frame.
 */
interface Anchor {
  x: number
  y: number
  z: number
  el: HTMLElement
  /** within this camera distance the element gets .is-near (details appear on zooming in) */
  near?: number
}
const anchors = new Map<string, Anchor>()

export function anchorRef(id: string, x: number, y: number, z: number, near?: number) {
  return (el: HTMLElement | null) => {
    if (el) {
      anchors.set(id, { x, y, z, el, near })
      el.style.visibility = 'hidden' // until first projected
    } else anchors.delete(id)
  }
}

const v = new THREE.Vector3()

/** Mount inside the Canvas, after the camera rig, so it uses this frame's camera. */
export function AnchorProjector() {
  useFrame(({ camera, size }) => {
    anchors.forEach((a) => {
      v.set(a.x, a.y, a.z)
      if (a.near) a.el.classList.toggle('is-near', camera.position.distanceTo(v) < a.near)
      v.project(camera)
      const visible = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15
      const st = a.el.style
      if (!visible) {
        if (st.visibility !== 'hidden') st.visibility = 'hidden'
        return
      }
      if (st.visibility === 'hidden') st.visibility = ''
      const px = ((v.x + 1) / 2) * size.width
      const py = ((1 - v.y) / 2) * size.height
      st.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`
      // nearer anchors stack above farther ones
      st.zIndex = String(Math.round((1 - v.z) * 10000))
    })
  })
  return null
}
