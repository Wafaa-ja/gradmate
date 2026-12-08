import { useStadiumView } from '../stadium/state'
import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { SCENE_READY } from './sceneReady'
import { walker } from '../nav/navigator'
import { useReducedMotion } from '../logic/useMotionPref'
import { Lights } from './Lights'
import { Ground } from './Ground'
import { CampusStadium } from '../stadium/CampusStadium'
import { Buildings } from './Buildings'
import { Character } from './Character'
import { CameraRig } from './CameraRig'
import { MarkerLayer } from './Markers'
import { AnchorProjector } from './anchors'
import { RouteLine } from './RouteLine'
import { ProcessionArrows } from './ProcessionArrows'
import { DayRoutes } from './DayRoutes'

/** Starting guess for "auto" quality: phones and low-core devices start light. */
function guessLow(): boolean {
  const nav = window.navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 4
  const mem = nav.deviceMemory ?? 4
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  return cores <= 4 || mem <= 3 || (!!coarse && window.devicePixelRatio > 2.5 && cores <= 6)
}

export function Experience() {
  const lang = useStore((s) => s.settings.lang)
  const stadiumOpen = useStadiumView(s => s.open)
  const quality = useStore((s) => s.settings.quality)
  const fastWalk = useStore((s) => s.settings.fastWalk)
  const reduced = useReducedMotion()
  // nothing to draw while the calendar, the closet or the letters page covers the map
  const covered = useStore((s) => s.tab !== 'map' || s.lettersOpen)
  const [autoLow, setAutoLow] = useState(guessLow)
  const low = quality === 'low' || (quality === 'auto' && autoLow)

  useEffect(() => walker.setSpeed(fastWalk, reduced), [fastWalk, reduced])

  // Limit device pixel ratio: phones with DPR 3 render at ≤1.5 (light) or ≤2 (high)
  const dprMax = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2)

  return (
    <>
    <Canvas
      className="scene"
      frameloop={stadiumOpen || covered ? 'never' : 'always'}
      dpr={[1, dprMax]}
      shadows={low ? false : { type: THREE.PCFShadowMap }}
      gl={{ antialias: !low, powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 40, near: 1, far: 2200, position: [170, 75, 90] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        const canvas = gl.domElement
        // A lost context is usually handed back (Chrome drops one when too many are open, or when
        // the GPU resets): wait for that before falling back to the list
        let giveUp = 0
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          console.warn('[GradMate] WebGL context lost; waiting for it to come back')
          giveUp = window.setTimeout(() => useStore.getState().setWebglFailed(true), 3000)
        })
        canvas.addEventListener('webglcontextrestored', () => {
          window.clearTimeout(giveUp)
          useStore.getState().setWebglFailed(false)
        })
      }}
      // R3F puts these on its wrapper div: a labelled region is valid ARIA and keeps the pin buttons inside reachable
      role="region"
      aria-label={t(lang, 'stationMap')}
    >
      <color attach="background" args={['#DCEBEF']} />
      <fog attach="fog" args={['#DCEBEF', 380, 1100]} />
      {quality === 'auto' && (
        <PerformanceMonitor onDecline={() => setAutoLow(true)} onIncline={() => {}} flipflops={2} />
      )}
      <Lights shadows={!low} />
      <Ground lowQuality={low} />
      <Suspense fallback={null}>
        <CampusStadium />
        <SceneReady />
      </Suspense>
      <Buildings lowQuality={low} />
      <DayRoutes />
      {/* order matters: Character advances the walker before CameraRig reads it */}
      <Character />
      <CameraRig />
      <ProcessionArrows />
      <RouteLine />
      <AnchorProjector />
    </Canvas>
    <MarkerLayer />
    </>
  )
}

/** Fires once the stadium model is in and a frame has drawn, so the landing curtain can fade away (App). */
function SceneReady() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let live = true
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new Event(SCENE_READY))))
    // The app opens on the calendar, where the map is paused: warm it up in the background
    // (compile every shader, upload every model and texture, draw one frame) so the first tap on
    // Map shows the campus at once instead of stalling.
    const warm = () => {
      if (!live) return
      gl.render(scene, camera)
    }
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 300))
    gl.compileAsync(scene, camera)
      .then(() => idle(warm))
      .catch(() => idle(warm))
    return () => {
      live = false
      cancelAnimationFrame(id)
    }
  }, [gl, scene, camera])
  return null
}
