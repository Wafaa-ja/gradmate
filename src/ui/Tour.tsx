import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useStore, type AppTab } from '../state/store'
import { t, type Key } from '../i18n/strings'

const SEEN = 'gradmate-tour'
const seen = () => {
  try {
    return localStorage.getItem(SEEN) === '1'
  } catch {
    return true
  }
}

export const useTour = create<{ open: boolean; started: boolean; show: () => void; close: () => void }>((set) => ({
  open: typeof localStorage !== 'undefined' && !seen(),
  started: false, // has it already opened on its first tab?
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

const STEPS: { tab: AppTab; title: Key; body: Key }[] = [
  { tab: 'events', title: 'tour1Title', body: 'tour1Body' },
  { tab: 'map', title: 'tour2Title', body: 'tour2Body' },
  { tab: 'closet', title: 'tour3Title', body: 'tour3Body' },
]

/** Three short cards on the first visit, one per tab. The menu can show them again. */
export function Tour() {
  const open = useTour((s) => s.open)
  return open ? <Cards /> : null
}

function Cards() {
  const lang = useStore((s) => s.settings.lang)
  // the card follows the tab, so it never describes a screen that is not showing
  const tab = useStore((s) => s.tab)
  const i = Math.max(0, STEPS.findIndex((s) => s.tab === tab))
  const head = useRef<HTMLHeadingElement>(null)
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  // only when it first opens: the ceremony day hides the card, and coming back must not change tabs
  useEffect(() => {
    if (useTour.getState().started) return
    useTour.setState({ started: true })
    useStore.getState().setTab(STEPS[0].tab)
  }, [])
  useEffect(() => head.current?.focus(), [i])

  const end = () => {
    useStore.getState().setTab('events')
    useTour.getState().close()
  }
  const next = () => {
    if (last) return end()
    useStore.getState().setTab(STEPS[i + 1].tab)
  }
  return (
    <div className="tour" data-step={i} role="dialog" aria-labelledby="tour-title">
      <h2 id="tour-title" ref={head} tabIndex={-1}>
        {t(lang, step.title)}
      </h2>
      <p>{t(lang, step.body)}</p>
      <div className="tour__foot">
        <small>{t(lang, 'tourStep', { n: i + 1, total: STEPS.length })}</small>
        {!last && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={end}>
            {t(lang, 'tourSkip')}
          </button>
        )}
        <button type="button" className="btn btn--primary btn--sm" onClick={next}>
          {t(lang, last ? 'tourDone' : 'tourNext')}
        </button>
      </div>
    </div>
  )
}
