/**
 * True when the browser can create a WebGL context at all.
 * `?nogl` in the URL forces the no-3D fallback (for testing / demoing the list-only mode).
 */
export function webglAvailable(): boolean {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('nogl')) return false
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
