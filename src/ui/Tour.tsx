import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { useStore, type AppTab } from '../state/store'
import { t, type Key } from '../i18n/strings'
import { useReducedMotion } from '../logic/useMotionPref'

const SEEN = 'gradmate-tour-2'
const seen = () => {
  try {
    return localStorage.getItem(SEEN) === '1'
  } catch {
    return true
  }
}

export const useTour = create<{ open: boolean; started: boolean; show: () => void; close: () => void }>((set) => ({
  open: typeof localStorage !== 'undefined' && !seen(),
  started: false, // has it already moved to its first tab?
  show: () => set({ open: true, started: false }),
  close: () => {
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      /* private mode: the tour just shows again next visit */
    }
    set({ open: false })
  },
}))

/**
 * One step: the tab it happens on, and the real control it points at. A step whose control is not
 * on screen (no mission today, the map without 3D…) still shows its card, just without the spotlight.
 */
type Step = { tab: AppTab; target: string; title: Key; body: Key }
export const TOUR_STEPS: Step[] = [
  { tab: 'events', target: '.gtoday', title: 'tut1Title', body: 'tut1Body' },
  { tab: 'events', target: '.kcal__grid', title: 'tut2Title', body: 'tut2Body' },
  { tab: 'map', target: '.today__main', title: 'tut3Title', body: 'tut3Body' },
  { tab: 'map', target: '.today__list', title: 'tut4Title', body: 'tut4Body' },
  { tab: 'map', target: '.hud-daycta', title: 'tut5Title', body: 'tut5Body' },
  { tab: 'closet', target: '.locker__count', title: 'tut6Title', body: 'tut6Body' },
  { tab: 'events', target: '.apphead__who', title: 'tut7Title', body: 'tut7Body' },
]

/**
 * First-visit walkthrough: it switches tabs by itself and puts a spotlight on the control each step
 * talks about. Skip on every step; shown once; the menu can show it again.
 * Rendered into <body>, outside the app, so screens that make the app inert (the closet, letters)
 * never lock its buttons.
 */
export function Tour() {
  const open = useTour((s) => s.open)
  return open ? createPortal(<Coach />, document.body) : null
}

type Box = { x: number; y: number; w: number; h: number }
const PAD = 6
const same = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h)

function Coach() {
  const lang = useStore((s) => s.settings.lang)
  const reduced = useReducedMotion()
  const [i, setI] = useState(0)
  const step = TOUR_STEPS[i]
  const last = i === TOUR_STEPS.length - 1
  const [box, setBox] = useState<Box | null>(null)
  // the card waits a moment for its control (the closet builds its 3D scene first), then shows anyway
  const [ready, setReady] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(150)

  useEffect(() => {
    if (!useTour.getState().started) useTour.setState({ started: true })
  }, [])

  // go to the step's tab, bring its control into view, then follow it every frame (the map's
  // cards and the calendar move as they settle)
  useEffect(() => {
    useStore.getState().setTab(step.tab)
    setBox(null)
    setReady(false)
    let raf = 0
    let scrolled = false
    const t0 = performance.now()
    const tick = (now: number) => {
      const el = document.querySelector<HTMLElement>(step.target)
      const r = el?.getBoundingClientRect()
      const vh = window.innerHeight
      if (el && r && r.width > 0 && r.height > 0) {
        if (!scrolled) {
          scrolled = true
          if (r.top < 0 || r.bottom > vh) el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
        }
        // a tall target (the calendar grid) is clipped to the screen
        const top = Math.max(r.top, 8)
        const bottom = Math.min(r.bottom, vh - 8)
        const next = { x: Math.round(r.left), y: Math.round(top), w: Math.round(r.width), h: Math.round(Math.max(bottom - top, 24)) }
        setBox((b) => (same(b, next) ? b : next))
        setReady(true)
      } else {
        setBox((b) => (b ? null : b))
        if (now - t0 > 2500) setReady(true)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [step, reduced])

  useEffect(() => {
    if (ready) head.current?.focus({ preventScroll: true })
  }, [ready, i])

  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight)
  }, [i, ready, lang])

  const end = () => {
    useStore.getState().setTab('events')
    useTour.getState().close()
  }
  const next = () => (last ? end() : setI(i + 1))
  const back = () => i > 0 && setI(i - 1)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // the card sits below the spotlight when there is room, otherwise above it, otherwise over the dock
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  let pos: CSSProperties = {}
  if (box) {
    const below = box.y + box.h + PAD + 12
    const above = box.y - PAD - 12 - cardH
    if (below + cardH < vh - 12) pos = { top: below }
    else if (above > 12) pos = { top: above }
    else pos = { bottom: 'calc(var(--dock, 72px) + 8px)' }
  }

  return (
    <div className={`coach${box ? '' : ' coach--dim'}${reduced ? ' coach--still' : ''}`} onClick={(e) => e.stopPropagation()}>
      {box && (
        <div
          className="coach__hole"
          aria-hidden="true"
          style={{ left: box.x - PAD, top: box.y - PAD, width: box.w + PAD * 2, height: box.h + PAD * 2 }}
        />
      )}
      {ready && (
        <div ref={card} className={`coach__card${box ? '' : ' coach__card--free'}`} style={pos} role="dialog" aria-modal="true" aria-labelledby="coach-title" aria-describedby="coach-body">
          <div className="coach__dots" aria-hidden="true">
            {TOUR_STEPS.map((_, k) => (
              <span key={k} className={k === i ? 'is-on' : k < i ? 'is-done' : ''} />
            ))}
          </div>
          <h2 id="coach-title" ref={head} tabIndex={-1}>
            {t(lang, step.title)}
          </h2>
          <p id="coach-body">{t(lang, step.body)}</p>
          <div className="coach__foot">
            <small>{t(lang, 'tourStep', { n: i + 1, total: TOUR_STEPS.length })}</small>
            {!last && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={end}>
                {t(lang, 'tourSkip')}
              </button>
            )}
            {i > 0 && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={back}>
                {t(lang, 'tourBack')}
              </button>
            )}
            <button type="button" className="btn btn--primary btn--sm" onClick={next}>
              {t(lang, last ? 'tourDone' : 'tourNext')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
