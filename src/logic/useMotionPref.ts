import { useEffect, useState } from 'react'
import { useStore } from '../state/store'

/** Reduced motion = the user's setting, or the device preference when set to "system". */
export function useReducedMotion(): boolean {
  const pref = useStore((s) => s.settings.motion)
  const [sys, setSys] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false,
  )
  useEffect(() => {
    if (!window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setSys(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return pref === 'reduce' || (pref === 'system' && sys)
}

/** The same rule, read once outside React (for timers in the ceremony-day player). */
export function reducedMotionNow(): boolean {
  const pref = useStore.getState().settings.motion
  if (pref !== 'system') return pref === 'reduce'
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
