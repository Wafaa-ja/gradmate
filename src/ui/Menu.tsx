import { useEffect, useRef, useState } from 'react'
import { useStore, type MotionPref, type Quality } from '../state/store'
import { t, fmtDate } from '../i18n/strings'
import { DATA, STATIONS, riyadhTime } from '../logic/stations'
import { viewStation } from '../logic/localize'
import { Icon } from './Icon'
import { DEMO_NOTICES, notify } from '../notify/notify'
import { useTour } from './Tour'

/** Settings, demo date tool and profile actions. */
export function Menu({ onEditProfile }: { onEditProfile: () => void }) {
  const open = useStore((s) => s.menuOpen)
  const lang = useStore((s) => s.settings.lang)
  const settings = useStore((s) => s.settings)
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
          <button type="button" className="btn btn--secondary btn--block" onClick={() => useStore.getState().setLettersOpen(true)}>
            <Icon name="mail" /> {t(lang, 'plTitle')}
          </button>

          {/* demo: send a pop-up notification the way the organisers would on ceremony day */}
          <h3>{t(lang, 'demoNotify')}</h3>
          <div className="menu__notices">
            {DEMO_NOTICES.map((n) => (
              <button key={n.kind} type="button" className="btn btn--ghost btn--block" onClick={() => {
                  setMenuOpen(false)
                  setTimeout(() => notify(n, lang), 400)
                }}>
                <Icon name="bell" /> {n.title[lang]}
              </button>
            ))}
          </div>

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
            <span>{t(lang, 'languageLbl')}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSettings({ lang: lang === 'ar' ? 'en' : 'ar' })}>
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>

          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              setMenuOpen(false)
              useTour.getState().show()
            }}
          >
            <Icon name="info" /> {t(lang, 'tourReplay')}
          </button>

          <h3>{t(lang, 'account')}</h3>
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
          <details className="menu__demo">
            <summary>{t(lang, 'demoTools')}</summary>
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
            <label className="setting setting--switch">
              <span>{t(lang, 'plOpenEarly')}</span>
              <input type="checkbox" role="switch" checked={settings.openLettersEarly} onChange={(e) => setSettings({ openLettersEarly: e.target.checked })} />
            </label>
            <label className="field">
              <span>{t(lang, 'dateTool')}</span>
              <select value={dateOverride ?? ''} onChange={(e) => setDateOverride(e.target.value || null)}>
                <option value="">{t(lang, 'dateReal')}</option>
                {presets.map((p) => (
                  <option key={p.value + p.label} value={p.value}>
                    {p.label} — {fmtDate(riyadhTime(p.value), lang, false)}
                  </option>
                ))}
              </select>
            </label>
          </details>
          <p className="fine">{t(lang, 'disclaimer')}</p>
        </div>
      </aside>
    </div>
  )
}
