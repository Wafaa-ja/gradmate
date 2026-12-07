/**
 * True when the browser can create a WebGL context at all.
 * `?nogl` in the URL forces the no-3D fallback (for testing / demoing the list-only mode).
 */
export function webglAvailable(): boolean {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('nogl')) return false
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    // give the probe context back at once: browsers allow only a few live WebGL contexts per page,
    // and a leaked one can push the map's own context out
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
