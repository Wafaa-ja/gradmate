import * as THREE from 'three'

/**
 * Shared materials (created once, reused by every mesh) in the KFUPM palette.
 * Primary: Turquoise #115F66, Green #009767, Beige #ECE0C7.
 * Secondary: Sand #AA8A6D, Yellow #F0BA4F, Blue #71B8D4.
 */
export const BRAND = {
  turquoise: '#115F66',
  green: '#009767',
  beige: '#ECE0C7',
  sand: '#AA8A6D',
  yellow: '#F0BA4F',
  blue: '#71B8D4',
}

const std = (color: string, roughness = 0.92, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })

export const M = {
  ground: std('#E6D8BA', 1),
  grass: std('#BFD3A0', 1),
  road: std('#5E6268', 0.95),
  lot: std('#6E7277', 0.95),
  paint: new THREE.MeshBasicMaterial({ color: '#F4F1EA' }),
  paving: std('#F2EADB', 0.98),
  // KFUPM precast concrete — warm beige, matte
  concrete: std('#E2D1AF', 0.95),
  concreteLight: std('#EEE2C9', 0.95),
  concreteShade: std('#C9B48E', 0.95),
  recess: std('#3E3A33', 1),
  glass: std('#1E4F55', 0.35, 0.1),
  turquoise: std(BRAND.turquoise, 0.7),
  green: std(BRAND.green, 0.7),
  trunk: std('#8C6E4E', 1),
  palm: std('#4F7A3A', 0.9),
  hill: std('#D9C9A5', 1),
  tower: std('#EFE7D6', 0.85),
  shelter: std(BRAND.turquoise, 0.6),
}

/** Soft round shadow texture used under the character (cheap contact shadow). */
let blob: THREE.CanvasTexture | null = null
export function shadowBlob(): THREE.CanvasTexture {
  if (blob) return blob
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  grd.addColorStop(0, 'rgba(0,0,0,0.55)')
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  blob = new THREE.CanvasTexture(c)
  return blob
}
