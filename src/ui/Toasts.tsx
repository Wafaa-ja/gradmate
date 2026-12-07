import { useStore } from '../state/store'

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  if (!toasts.length) return null
  return (
    <div className="toasts" aria-hidden="true">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.text}
        </div>
      ))}
    </div>
  )
}

/** Polite live region: route start, arrival, stop and unreachable messages for screen readers. */
export function LiveRegion() {
  const a = useStore((s) => s.announcement)
  const toasts = useStore((s) => s.toasts)
  return (
    <div className="sr-only" aria-live="polite" role="status">
      {a}
      {toasts.length ? ` ${toasts[toasts.length - 1].text}` : ''}
    </div>
  )
}
