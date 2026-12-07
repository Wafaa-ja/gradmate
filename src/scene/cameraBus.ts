/** Tiny event bus so HUD buttons (zoom, recentre) can talk to the camera rig without re-renders. */
type Cmd = { type: 'zoom'; factor: number } | { type: 'recenter' } | { type: 'focus'; x: number; z: number; distance?: number }
const subs = new Set<(c: Cmd) => void>()
export const cameraBus = {
  send(c: Cmd) {
    subs.forEach((s) => s(c))
  },
  on(fn: (c: Cmd) => void) {
    subs.add(fn)
    return () => {
      subs.delete(fn)
    }
  },
}
