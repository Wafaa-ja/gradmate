import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { COLLEGES } from '../data/colleges'
import { STATIONS, nowMs } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { invitationsAvailable, inviteSlots } from '../logic/invites'
import { useReducedMotion } from '../logic/useMotionPref'
import { webglAvailable } from '../logic/webgl'
import { Icon } from '../ui/Icon'
import { InviteForm } from './InviteForm'
import type { EnvelopeState } from './LockerItems'

const LockerScene = lazy(() => import('./LockerScene').then((m) => ({ default: m.LockerScene })))

const ITEMS = [
  { id: 'gown', key: 'itemGown', station: 'gown-pickup' },
  { id: 'invitations', key: 'itemInvitations', station: 'invitations' },
  { id: 'extraInvite', key: 'itemExtraInvite', station: 'rehearsal' },
  { id: 'certificate', key: 'itemCertificate', station: 'certificate' },
] as const

/**
 * "My locker": a full-screen, movie-style 3D scene of the graduate's school locker.
 * Collected items appear inside it; on invitations day the envelopes in the door basket open
 * the invitation letter. The DOM layer mirrors every 3D action (keyboard / screen readers).
 */
export function Locker() {
  const open = useStore((s) => s.lockerOpen)
  if (!open) return null
  return <LockerView />
}

function LockerView() {
  const lang = useStore((s) => s.settings.lang)
  const quality = useStore((s) => s.settings.quality)
  const profile = useStore((s) => s.profile)!
  const collected = useStore((s) => s.collected)
  const guests = useStore((s) => s.guests)
  const dateOverride = useStore((s) => s.dateOverride)
  const fresh = useStore((s) => s.lockerNew)
  const { closeLocker } = useStore.getState()
  const reduced = useReducedMotion()
  const [gl] = useState(webglAvailable)
  const [slot, setSlot] = useState<number | null>(null)
  const [intro, setIntro] = useState(!reduced)
  const head = useRef<HTMLHeadingElement>(null)

  const now = nowMs(dateOverride)
  const invitesOpen = invitationsAvailable(now, collected)
  const slots = inviteSlots(collected)

  // everything behind the locker is inert (not focusable, hidden from screen readers)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    const sibs = el?.parentElement ? [...el.parentElement.children].filter((c) => c !== el && !c.classList.contains('toasts') && !c.classList.contains('sr-only')) : []
    sibs.forEach((c) => c.setAttribute('inert', ''))
    return () => sibs.forEach((c) => c.removeAttribute('inert'))
  }, [])

  useEffect(() => {
    head.current?.focus({ preventScroll: true })
    const id = setTimeout(() => setIntro(false), 2600)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    if (slot !== null) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeLocker()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [slot, closeLocker])

  // the item that just arrived gets a subtitle-style caption
  const [caption, setCaption] = useState<string | null>(null)
  useEffect(() => {
    if (!fresh) return
    const it = ITEMS.find((i) => i.id === fresh)
    if (!it) return
    const id1 = setTimeout(() => setCaption(t(lang, 'lockerNewItem', { item: t(lang, it.key) })), reduced ? 0 : 1600)
    const id2 = setTimeout(() => setCaption(null), reduced ? 4000 : 5600)
    return () => {
      clearTimeout(id1)
      clearTimeout(id2)
    }
  }, [fresh, lang, reduced])

  const envelopes = useMemo(() => {
    const out: { slot: number; state: EnvelopeState; name: string | null }[] = []
    for (let s = 0; s < 3; s++) {
      const g = guests.find((x) => x.slot === s)
      const locked = !invitesOpen || s >= slots
      out.push({ slot: s, state: locked ? 'locked' : g ? (g.sentAt ? 'sent' : 'draft') : 'blank', name: g?.name ?? null })
    }
    return out
  }, [guests, invitesOpen, slots])

  const pick = useCallback((s: number) => setSlot(s), [])
  const has = { gown: collected.includes('gown'), certificate: collected.includes('certificate') }
  const count = ITEMS.filter((i) => collected.includes(i.id)).length
  const low = quality === 'low'
  const stationTitle = (id: string) => {
    const s = STATIONS.find((x) => x.id === id)
    return s ? viewStation(s, lang, profile.gender).title : id
  }

  return (
    <div ref={root} className={`locker${intro ? ' locker--intro' : ''}${slot !== null ? ' locker--writing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="locker-title">
      {gl ? (
        <Suspense fallback={<div className="locker__loading">{t(lang, 'loading')}</div>}>
          <LockerScene
            lang={lang}
            gender={profile.gender}
            sash={COLLEGES[profile.college].color}
            name={profile.name}
            has={has}
            envelopes={envelopes}
            fresh={fresh}
            focus={slot !== null ? 'door' : 'locker'}
            reduced={reduced}
            low={low}
            onEnvelope={pick}
          />
        </Suspense>
      ) : (
        <div className="locker__flat" aria-hidden="true" />
      )}

      {/* film treatment: vignette, grain, letterbox bars during the opening shot */}
      <div className="film film--vignette" aria-hidden="true" />
      {!reduced && <div className="film film--grain" aria-hidden="true" />}
      <div className="film film--bars" aria-hidden="true" />
      {intro && (
        <div className="locker__titlecard" aria-hidden="true">
          <span>{t(lang, 'batch')}</span>
          <strong>{t(lang, 'lockerTitle')}</strong>
        </div>
      )}

      <header className="locker__top">
        <button type="button" className="icon-btn" onClick={closeLocker} aria-label={t(lang, 'back')}>
          <Icon name="close" />
        </button>
        <div className="locker__title">
          <h2 id="locker-title" ref={head} tabIndex={-1}>
            {t(lang, 'lockerTitle')}
            <span className="locker__plate">#57{profile.name ? ` · ${profile.name}` : ''}</span>
          </h2>
          <p>{t(lang, 'lockerSub')}</p>
        </div>
        <span className="chip locker__count">{t(lang, 'lockerCount', { n: count, total: ITEMS.length })}</span>
      </header>

      {caption && (
        <p className="locker__caption" role="status">
          {caption}
        </p>
      )}

      {slot === null && (
        <div className="locker__tray">
          <section className="locker__invites" aria-label={t(lang, 'itemInvitations')}>
            <p className="locker__hint">{invitesOpen ? t(lang, 'lockerHint') : t(lang, 'lockerInvitesSoon')}</p>
            <div className="env-row">
              {envelopes.map((e) => {
                const locked = e.state === 'locked'
                const label = e.slot === 2 ? t(lang, 'inviteExtra') : t(lang, 'inviteSlot', { n: e.slot + 1 })
                const status =
                  e.slot === 2 && invitesOpen && locked
                    ? t(lang, 'inviteExtraLocked')
                    : locked
                      ? t(lang, 'lockerUnlockAt', { station: stationTitle('invitations') })
                      : e.state === 'sent'
                        ? t(lang, 'inviteSent', { name: e.name ?? '' })
                        : e.state === 'draft'
                          ? t(lang, 'inviteDraft', { name: e.name ?? '' })
                          : t(lang, 'inviteEmpty')
                return (
                  <button key={e.slot} type="button" className={`env env--${e.slot} env--${e.state}`} disabled={locked} onClick={() => setSlot(e.slot)}>
                    <span className="env__icon" aria-hidden="true">
                      {e.state === 'sent' ? <span className="env__seal" /> : null}
                    </span>
                    <span className="env__txt">
                      <strong>{label}</strong>
                      <small>{status}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
          <ul className="locker__items" aria-label={t(lang, 'items')}>
            {ITEMS.map((it) => {
              const got = collected.includes(it.id)
              return (
                <li key={it.id} className={`litem${got ? ' litem--got' : ''}${fresh === it.id ? ' litem--fresh' : ''}`}>
                  <span className="litem__box" aria-hidden="true">
                    {got ? <Icon name="check" size={16} /> : null}
                  </span>
                  <span>
                    <strong>{t(lang, it.key)}</strong>
                    {!got && <small>{t(lang, 'lockerUnlockAt', { station: stationTitle(it.station) })}</small>}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {slot !== null && <InviteForm slot={slot} onClose={() => setSlot(null)} />}
    </div>
  )
}
