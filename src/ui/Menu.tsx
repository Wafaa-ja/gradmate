import { useEffect, useRef, useState } from 'react'
import { useStore, type MotionPref, type Quality } from '../state/store'
import { t, fmtDate } from '../i18n/strings'
import { DATA, STATIONS, riyadhTime } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { Icon } from './Icon'

const ITEMS = [
  { id: 'gown', key: 'itemGown' },
  { id: 'invitations', key: 'itemInvitations' },
  { id: 'extraInvite', key: 'itemExtraInvite' },
  { id: 'certificate', key: 'itemCertificate' },
] as const

/** Settings, demo date tool, locker and profile actions. */
export function Menu({ onEditProfile }: { onEditProfile: () => void }) {
  const open = useStore((s) => s.menuOpen)
  const lang = useStore((s) => s.settings.lang)
  const settings = useStore((s) => s.settings)
  const collected = useStore((s) => s.collected)
  const dateOverride = useStore((s) => s.dateOverride)
  const profile = useStore((s) => s.profile)!
  const { setSettings, setDateOverride, setMenuOpen } = useStore.getState()
  const [confirmReset, setConfirmReset] = useState(false)
  const headRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!open) return
    headRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setMenuOpen])

  if (!open) return null

  // date presets: the opening of each station + ceremony evening (Riyadh time)
  const presets = [
    ...STATIONS.map((s) => ({ value: s.opens_at.slice(0, 16), label: `${s.order}. ${viewStation(s, lang, profile.gender).title}` })),
    { value: `${DATA.meta.ceremony.date}T20:30`, label: t(lang, 'countdownToday') },
  ]

  const radio = <T extends string>(name: string, value: T, opts: { v: T; label: string }[], on: (v: T) => void) => (
    <div className="seg seg--sm" role="radiogroup" aria-label={name}>
      {opts.map((o) => (
        <label key={o.v} className={`seg__opt${value === o.v ? ' is-on' : ''}`}>
          <input type="radio" name={name} checked={value === o.v} onChange={() => on(o.v)} />
          {o.label}
        </label>
      ))}
    </div>
  )

  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && setMenuOpen(false)}>
      <aside className="menu" role="dialog" aria-modal="true" aria-labelledby="menu-title">
        <header className="drawer__head">
          <h2 id="menu-title" ref={headRef} tabIndex={-1}>
            {t(lang, 'menu')}
          </h2>
          <button type="button" className="icon-btn icon-btn--flat" onClick={() => setMenuOpen(false)} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        </header>
        <div className="drawer__body">
          <h3>{t(lang, 'locker')}</h3>
          <button type="button" className="btn btn--secondary btn--block" onClick={() => useStore.getState().openLocker()}>
            <Icon name="locker" /> {t(lang, 'openLocker')}
          </button>
          <ul className="locker-list">
            {ITEMS.map((it) => {
              const has = collected.includes(it.id)
              return (
                <li key={it.id} className={has ? 'is-on' : ''}>
                  <span className="locker-list__box" aria-hidden="true">
                    {has ? <Icon name="check" /> : null}
                  </span>
                  <span>{t(lang, it.key)}</span>
                  <span className="sr-only">{has ? t(lang, 'stateDone') : t(lang, 'stateUpcoming')}</span>
                </li>
              )
            })}
          </ul>

          <h3>{t(lang, 'settings')}</h3>
          <div className="setting">
            <span>{t(lang, 'reduceMotion')}</span>
            {radio<MotionPref>('motion', settings.motion, [
              { v: 'system', label: t(lang, 'motionSystem') },
              { v: 'reduce', label: t(lang, 'motionReduce') },
              { v: 'full', label: t(lang, 'motionFull') },
            ], (motion) => setSettings({ motion }))}
          </div>
          <div className="setting">
            <span>{t(lang, 'quality')}</span>
            {radio<Quality>('quality', settings.quality, [
              { v: 'auto', label: t(lang, 'qAuto') },
              { v: 'high', label: t(lang, 'qHigh') },
              { v: 'low', label: t(lang, 'qLow') },
            ], (quality) => setSettings({ quality }))}
          </div>
          <label className="setting setting--switch">
            <span>{t(lang, 'fastWalk')}</span>
            <input type="checkbox" role="switch" checked={settings.fastWalk} onChange={(e) => setSettings({ fastWalk: e.target.checked })} />
          </label>
          <div className="setting">
            <span>{t(lang, 'language')}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}>
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>

          <h3>{t(lang, 'dateTool')}</h3>
          <label className="field">
            <span className="sr-only">{t(lang, 'dateTool')}</span>
            <select value={dateOverride ?? ''} onChange={(e) => setDateOverride(e.target.value || null)}>
              <option value="">{t(lang, 'dateReal')}</option>
              {presets.map((p) => (
                <option key={p.value + p.label} value={p.value}>
                  {p.label} — {fmtDate(riyadhTime(p.value), lang, false)}
                </option>
              ))}
            </select>
          </label>

          <h3>{t(lang, 'editProfile')}</h3>
          <div className="stack">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setMenuOpen(false)
                onEditProfile()
              }}
            >
              <Icon name="user" /> {t(lang, 'editProfile')}
            </button>
            {!confirmReset ? (
              <button type="button" className="btn btn--danger-ghost" onClick={() => setConfirmReset(true)}>
                {t(lang, 'resetAll')}
              </button>
            ) : (
              <div className="confirm" role="alert">
                <p>{t(lang, 'resetAll')}?</p>
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => {
                    useStore.getState().resetProfile()
                    setConfirmReset(false)
                    setMenuOpen(false)
                  }}
                >
                  ✓
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)}>
                  {t(lang, 'close')}
                </button>
              </div>
            )}
          </div>
          <p className="fine">{t(lang, 'disclaimer')}</p>
        </div>
      </aside>
    </div>
  )
}
