import { lettersSealed, nowMs } from '../logic/stations'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { fmtDate, t } from '../i18n/strings'
import { deleteLetter, hideLetter, listLetters } from '../logic/letters'
import { LetterCard } from '../letters/LetterCard'
import { Icon } from '../ui/Icon'

/** The signed-in graduate's letters, re-read after changes. */
export function useMyLetters() {
  // only the graduate's own record: a sign-up without one must not be shown someone else's letters
  const me = useStore((s) => s.profile?.graduateId)
  useStore((s) => s.lettersOpen) // re-read when the send page closes
  const [, setVersion] = useState(0)
  const refresh = () => setVersion((v) => v + 1)

  // a letter sent from another tab of this browser shows up without a reload
  useEffect(() => {
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  return { letters: me ? listLetters(me) : [], hidden: me ? listLetters(me, { hidden: true }) : [], refresh }
}

/**
 * Letters sent to this graduate. In the 3D locker they stand on the top shelf (ShelfLetters) and
 * this component's stack button is only there for keyboard and screen readers; without 3D it is
 * the visible stack. Either one fans the letters out; a letter can be hidden or deleted.
 */
export function ReceivedLetters({
  letters,
  hidden,
  refresh,
  fanned,
  setFanned,
  onShelf,
}: ReturnType<typeof useMyLetters> & { fanned: boolean; setFanned: (v: boolean) => void; onShelf: boolean }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const writing = useStore((s) => s.lettersOpen)
  const [showHidden, setShowHidden] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const dateOverride = useStore((s) => s.dateOverride)
  const early = useStore((s) => s.settings.openLettersEarly)
  const sealed = !early && lettersSealed(nowMs(dateOverride))
  const head = useRef<HTMLHeadingElement>(null)

  const shown = showHidden ? hidden : letters
  const current = sealed ? null : (shown.find((l) => l.id === openId) ?? null)

  const back = () => {
    setConfirm(false)
    if (current) setOpenId(null)
    else {
      setFanned(false)
      setShowHidden(false)
    }
  }

  useEffect(() => {
    if (!fanned || writing) return
    head.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && back()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fanned, openId, showHidden, writing])

  const act = (fn: () => void) => {
    fn()
    setOpenId(null)
    setConfirm(false)
    refresh()
  }

  return (
    <>
      <button type="button" className={`pstack${letters.length ? '' : ' pstack--empty'}${onShelf ? ' pstack--shelf' : ''}`} onClick={() => setFanned(true)} aria-label={t(lang, 'plStackLabel', { n: letters.length })}>
        <span className="pstack__pile" aria-hidden="true">
          {(letters.length ? letters.slice(0, 3) : [null]).reverse().map((l, i) => (
            <span key={l?.id ?? i} className={`penv${l ? ` plcard--${l.style}` : ''}`} />
          ))}
          {letters.length > 0 && <span className="pstack__badge">{letters.length}</span>}
        </span>
        <span className="pstack__label">{t(lang, 'plInbox')}</span>
      </button>

      {fanned && (
        <div className="pfan" role="dialog" aria-modal="true" aria-labelledby="pfan-title" onClick={(e) => e.target === e.currentTarget && back()}>
          <div className="pfan__panel">
            <header className="pfan__head">
              {current && (
                <button type="button" className="icon-btn icon-btn--flat" onClick={back} aria-label={t(lang, 'back')}>
                  <Icon name={lang === 'ar' ? 'arrowNext' : 'arrowPrev'} />
                </button>
              )}
              <h2 id="pfan-title" ref={head} tabIndex={-1}>
                {t(lang, showHidden ? 'plHidden' : 'plInbox')}
              </h2>
              <button
                type="button"
                className="icon-btn icon-btn--flat"
                onClick={() => {
                  setFanned(false)
                  setOpenId(null)
                  setShowHidden(false)
                  setConfirm(false)
                }}
                aria-label={t(lang, 'close')}
              >
                <Icon name="close" />
              </button>
            </header>

            {current ? (
              <>
                <LetterCard lang={lang} style={current.style} text={current.text} from={current.senderName} to={profile.name} sentAt={current.sentAt} />
                {confirm ? (
                  <div className="pl__actions" role="alert">
                    <p className="pfan__ask">{t(lang, 'plDeleteAsk')}</p>
                    <button type="button" className="btn btn--ghost" onClick={() => setConfirm(false)}>
                      {t(lang, 'plKeep')}
                    </button>
                    <button type="button" className="btn btn--danger" onClick={() => act(() => deleteLetter(current.id))}>
                      {t(lang, 'plDelete')}
                    </button>
                  </div>
                ) : (
                  <div className="pl__actions">
                    <button type="button" className="btn btn--ghost" onClick={() => act(() => hideLetter(current.id, !current.hidden))}>
                      {t(lang, current.hidden ? 'plUnhide' : 'plHide')}
                    </button>
                    <button type="button" className="btn btn--danger-ghost" onClick={() => setConfirm(true)}>
                      {t(lang, 'plDelete')}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                {sealed ? (
                  <p className="muted pfan__empty">{letters.length ? t(lang, 'plSealed', { n: letters.length }) : t(lang, 'plSealedNone')}</p>
                ) : shown.length ? (
                  <ul className="pfan__list">
                    {shown.map((l, i) => (
                      <li key={l.id} style={{ ['--i' as string]: i }}>
                        <button type="button" className={`pfan__env plcard--${l.style}`} onClick={() => setOpenId(l.id)}>
                          <strong>{l.senderName}</strong>
                          <small>{fmtDate(l.sentAt, lang, false)}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted pfan__empty">{t(lang, 'plEmptyInbox')}</p>
                )}
                {!sealed && (hidden.length > 0 || showHidden) && (
                  <button type="button" className="pl__link" onClick={() => setShowHidden(!showHidden)}>
                    {showHidden ? t(lang, 'plBackToInbox') : t(lang, 'plShowHidden', { n: hidden.length })}
                  </button>
                )}
                <button type="button" className="btn btn--secondary btn--block" onClick={() => useStore.getState().setLettersOpen(true)}>
                  <Icon name="mail" /> {t(lang, 'plWriteOne')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
