/**
 * Global pointer tracker that tells a real TAP apart from a drag or a pinch.
 * Map markers are DOM buttons; they only act when `isTap()` is true, so dragging the map
 * across a marker or pinching never selects a station.
 */
const TAP_MOVE_PX = 10
const TAP_MAX_MS = 700

const active = new Map<number, { x: number; y: number }>()
let maxPointers = 0
let moved = 0
let downAt = 0
let cancelled = false

function onDown(e: PointerEvent) {
  if (active.size === 0) {
    maxPointers = 0
    moved = 0
    downAt = performance.now()
    cancelled = false
  }
  active.set(e.pointerId, { x: e.clientX, y: e.clientY })
  maxPointers = Math.max(maxPointers, active.size)
}
function onMove(e: PointerEvent) {
  const p = active.get(e.pointerId)
  if (!p) return
  moved = Math.max(moved, Math.hypot(e.clientX - p.x, e.clientY - p.y))
}
function onUp(e: PointerEvent) {
  active.delete(e.pointerId)
}
function onCancel(e: PointerEvent) {
  cancelled = true
  active.delete(e.pointerId)
}

let installed = false
export function installGestureTracker() {
  if (installed || typeof window === 'undefined') return
  installed = true
  window.addEventListener('pointerdown', onDown, { capture: true, passive: true })
  window.addEventListener('pointermove', onMove, { capture: true, passive: true })
  window.addEventListener('pointerup', onUp, { capture: true, passive: true })
  window.addEventListener('pointercancel', onCancel, { capture: true, passive: true })
}

/**
 * True when the last completed gesture was a single short, still press.
 * Keyboard activation (no pointer involved, e.detail === 0) always counts as a tap.
 */
export function isTap(e?: { detail?: number }): boolean {
  if (e && e.detail === 0) return true
  return !cancelled && maxPointers <= 1 && moved < TAP_MOVE_PX && performance.now() - downAt < TAP_MAX_MS
}
