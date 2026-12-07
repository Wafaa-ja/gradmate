import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { useReducedMotion } from '../logic/useMotionPref'

const COLORS = ['#115F66', '#009767', '#F0BA4F', '#71B8D4', '#AA8A6D', '#ECE0C7']

/** Short brand-coloured burst when a station is completed (just a message with reduced motion). */
export function Celebration() {
  const n = useStore((s) => s.celebrate)
  const lang = useStore((s) => s.settings.lang)
  const completed = useStore((s) => s.completed)
  const reduced = useReducedMotion()
  const [show, setShow] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setShow(n)
    const id = setTimeout(() => setShow(0), 2200)
    return () => clearTimeout(id)
  }, [n])
  if (!show) return null
  const big = completed[completed.length - 1] === 'certificate'
  return (
    <div className="celebrate" aria-hidden="true">
      {!reduced &&
        Array.from({ length: 28 }, (_, i) => (
          <i
            key={`${show}-${i}`}
            style={{
              background: COLORS[i % COLORS.length],
              insetInlineStart: `${(i * 37) % 100}%`,
              animationDelay: `${(i % 7) * 60}ms`,
              transform: `rotate(${i * 47}deg)`,
            }}
          />
        ))}
      <div className="celebrate__msg">{t(lang, big ? 'celebrateBig' : 'celebrate')}</div>
    </div>
  )
}
