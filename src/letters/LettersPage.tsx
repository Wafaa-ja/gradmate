import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useStore } from '../state/store'
import { t, type Key } from '../i18n/strings'
import { COLLEGES } from '../data/colleges'
import type { Graduate } from '../data/types'
import { GRADUATES, findGraduateByStudentId, graduateOf } from '../logic/stations'
import {
  LETTER_MAX,
  LETTER_STYLES,
  NAME_MAX,
  cleanSenderId,
  getSender,
  searchGraduates,
  sendLetter,
  setSender,
  type LetterStyle,
  type SendError,
  type Sender,
} from '../logic/letters'
import { Icon } from '../ui/Icon'
import { CasBrand } from '../ui/CasBrand'
import { LetterCard } from './LetterCard'

type Step = 'signin' | 'find' | 'write' | 'preview' | 'done'

const STYLE_KEYS: Record<LetterStyle, Key> = { turquoise: 'plStyleTurquoise', beige: 'plStyleBeige', green: 'plStyleGreen', night: 'plStyleNight' }
const ERROR_KEYS: Record<SendError, Key> = {
  noSender: 'plErrId',
  noName: 'plErrName',
  noRecipient: 'plErrRecipient',
  empty: 'plErrEmpty',
  tooLong: 'plErrLong',
  rateLimited: 'plErrWait',
}

/** "رسائل بترولية": sign in (mock) → find the graduate → write → preview → send. */
export function LettersPage() {
  const open = useStore((s) => s.lettersOpen)
  if (!open) return null
  return <LettersFlow />
}

function LettersFlow() {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)
  const close = () => useStore.getState().setLettersOpen(false)

  const [sender, setSenderState] = useState<Sender | null>(() => {
    const saved = getSender()
    if (saved) return saved
    // already signed in to the app as a graduate: use that record, do not ask again
    const mine = profile?.graduateId ? graduateOf(profile) : undefined
    if (!mine) return null
    const me = { id: mine.student_id, name: profile!.name }
    setSender(me)
    return me
  })
  const [step, setStep] = useState<Step>(sender ? 'find' : 'signin')
  // a graduate already signed in to the app only has to confirm their ID
  const [idInput, setIdInput] = useState(() => (profile?.graduateId && graduateOf(profile)?.student_id) || '')
  const [query, setQuery] = useState('')
  const [to, setTo] = useState<Graduate | null>(null)
  const [text, setText] = useState('')
  const [style, setStyle] = useState<LetterStyle>('turquoise')
  const [name, setName] = useState(sender?.name ?? '')
  const [error, setError] = useState<{ key: Key; seconds?: number } | null>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const root = useRef<HTMLDivElement>(null)

  // everything behind the page is inert while it is open
  useEffect(() => {
    const el = root.current
    const sibs = el?.parentElement
      ? [...el.parentElement.children].filter((c) => c !== el && !c.hasAttribute('inert') && !c.classList.contains('toasts') && !c.classList.contains('sr-only'))
      : []
    sibs.forEach((c) => c.setAttribute('inert', ''))
    return () => sibs.forEach((c) => c.removeAttribute('inert'))
  }, [])

  useEffect(() => head.current?.focus({ preventScroll: true }), [step])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (s: Step) => {
    setError(null)
    setStep(s)
  }

  const signIn = (e: FormEvent) => {
    e.preventDefault()
    const id = cleanSenderId(idInput)
    if (!id) return setError({ key: 'plErrId' })
    const known = findGraduateByStudentId(id)?.name ?? ''
    const next = { id, name: known }
    setSender(next)
    setSenderState(next)
    setName(known)
    go('find')
  }

  const signOut = () => {
    setSender(null)
    setSenderState(null)
    setIdInput('')
    setName('')
    go('signin')
  }

  const toPreview = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setError({ key: 'plErrEmpty' })
    if (!name.trim()) return setError({ key: 'plErrName' })
    go('preview')
  }

  const send = () => {
    const r = sendLetter({ graduateId: to!.graduate_id, senderId: sender!.id, senderName: name, text, style })
    if (!r.ok) return setError({ key: ERROR_KEYS[r.error], seconds: r.retryInMs && Math.ceil(r.retryInMs / 1000) })
    go('done')
  }

  const another = () => {
    setTo(null)
    setQuery('')
    setText('')
    go('find')
  }

  const college = (g: Graduate) => COLLEGES[g.college_code][lang === 'ar' ? 'ar' : 'en']
  const results = searchGraduates(query)
  const title: Record<Step, Key> = { signin: 'plSignInTitle', find: 'plFindTitle', write: 'plWriteTitle', preview: 'plPreviewTitle', done: 'plDoneTitle' }
  const alert = error && (
    <p className="note note--warn" role="alert">
      <Icon name="alert" size={18} /> {t(lang, error.key, { s: error.seconds ?? '' })}
    </p>
  )

  return (
    <div ref={root} className="pl cas" role="dialog" aria-modal="true" aria-labelledby="pl-title">
      <div className="pl__wrap">
        <button type="button" className="pl__x" onClick={close} aria-label={t(lang, 'close')}>
          <Icon name="close" />
        </button>
        <header className="pl__head">
          <CasBrand badge={t(lang, 'demoBadge')} />
          <div>
            <p className="eyebrow">{t(lang, 'plTitle')}</p>
            <h2 id="pl-title" ref={head} tabIndex={-1}>
              {t(lang, title[step])}
            </h2>
          </div>
        </header>

        {sender && step !== 'signin' && step !== 'done' && (
          <p className="pl__who">
            <span>
              {t(lang, 'plSignedAs')} <bdi>{sender.id}</bdi>
            </span>
            <button type="button" className="pl__link" onClick={signOut}>
              {t(lang, 'plSwitch')}
            </button>
          </p>
        )}

        {step === 'signin' && (
          <form className="pl__body" onSubmit={signIn} noValidate>
            <p className="muted">{t(lang, 'plIntro')}</p>
            <label className="field">
              <span>{t(lang, 'plKfupmId')}</span>
              <input
                value={idInput}
                onChange={(e) => {
                  setIdInput(e.target.value)
                  setError(null)
                }}
                dir="ltr"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder="s2020xxxxx"
              />
            </label>
            {alert}
            <button type="submit" className="cas__submit">
              {t(lang, 'loginBtn')}
            </button>
            <p className="fine">{t(lang, 'plMockNote', { id: GRADUATES[1].student_id })}</p>
          </form>
        )}

        {step === 'find' && (
          <div className="pl__body">
            <label className="field">
              <span>{t(lang, 'plSearch')}</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t(lang, 'plSearchPh')} autoComplete="off" />
            </label>
            <ul className="pl__results">
              {results.map((g) => (
                <li key={g.graduate_id}>
                  <button
                    type="button"
                    className="pl__result"
                    onClick={() => {
                      setTo(g)
                      go('write')
                    }}
                  >
                    <span className="pl__dot" style={{ background: COLLEGES[g.college_code].color }} aria-hidden="true" />
                    <span>
                      <strong>{g.name}</strong>
                      <small>{college(g)}</small>
                    </span>
                    <Icon name={lang === 'ar' ? 'arrowPrev' : 'arrowNext'} size={18} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="muted" role="status">
              {query.trim().length >= 2 && !results.length ? t(lang, 'plNoResults') : ''}
            </p>
          </div>
        )}

        {step === 'write' && to && (
          <form className="pl__body" onSubmit={toPreview} noValidate>
            <p className="pl__recipient">
              <span>
                <strong>{to.name}</strong>
                <small>{college(to)}</small>
              </span>
              <button type="button" className="pl__link" onClick={() => go('find')}>
                {t(lang, 'plChange')}
              </button>
            </p>
            <label className="field">
              <span>{t(lang, 'plMessage')}</span>
              <textarea
                value={text}
                maxLength={LETTER_MAX}
                rows={6}
                dir="auto"
                placeholder={t(lang, 'plMessagePh')}
                aria-describedby="pl-count"
                onChange={(e) => {
                  setText(e.target.value)
                  setError(null)
                }}
              />
            </label>
            <p id="pl-count" className={`pl__count${text.length >= LETTER_MAX ? ' is-full' : ''}`}>
              <bdi dir="ltr">
                {text.length}/{LETTER_MAX}
              </bdi>
            </p>
            <fieldset className="field">
              <legend>{t(lang, 'plStyle')}</legend>
              <div className="pl__styles">
                {LETTER_STYLES.map((s) => (
                  <label key={s} className={`pl__swatch plcard--${s}${style === s ? ' is-on' : ''}`}>
                    <input type="radio" name="pl-style" checked={style === s} onChange={() => setStyle(s)} />
                    {t(lang, STYLE_KEYS[s])}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span>{t(lang, 'plSenderName')}</span>
              <input value={name} maxLength={NAME_MAX} autoComplete="name" onChange={(e) => setName(e.target.value)} />
            </label>
            {alert}
            <button type="submit" className="btn btn--primary btn--block">
              {t(lang, 'plPreviewBtn')}
            </button>
          </form>
        )}

        {step === 'preview' && to && (
          <div className="pl__body">
            <LetterCard lang={lang} style={style} text={text.trim()} from={name.trim()} to={to.name} />
            {alert}
            <div className="pl__actions">
              <button type="button" className="btn btn--ghost" onClick={() => go('write')}>
                {t(lang, 'plEdit')}
              </button>
              <button type="button" className="btn btn--primary" onClick={send}>
                <Icon name="send" /> {t(lang, 'plSend')}
              </button>
            </div>
          </div>
        )}

        {step === 'done' && to && (
          <div className="pl__body pl__done">
            <span className="pl__tick" aria-hidden="true">
              <Icon name="check" size={34} />
            </span>
            <p role="status">{t(lang, 'plDoneBody', { name: to.name })}</p>
            <div className="pl__actions">
              <button type="button" className="btn btn--ghost" onClick={another}>
                {t(lang, 'plAnother')}
              </button>
              <button type="button" className="btn btn--primary" onClick={close}>
                {t(lang, 'close')}
              </button>
            </div>
          </div>
        )}
      </div>
      <p className="cas__foot">{t(lang, 'plDemoNote')}</p>
    </div>
  )
}
