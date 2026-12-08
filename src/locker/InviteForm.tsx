import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { t, fmtDate } from '../i18n/strings'
import { CEREMONY_AT } from '../logic/stations'
import {
  CATEGORIES,
  NAME_MAX,
  NOTE_MAX,
  RELATIONS,
  formatPhone,
  guestGate,
  inviteMessage,
  normalizePhone,
  type Guest,
  type GuestCategory,
  type Relation,
} from '../logic/invites'
import { ENVELOPE_COLORS } from './LockerItems'
import { Icon } from '../ui/Icon'

/**
 * The invitation, written on a letter: guest name, mobile (WhatsApp), relationship, guest type
 * (which decides the stadium gate), the under-8 rule, and a personal note. "Send" seals the
 * envelope in the locker and opens WhatsApp with the message ready.
 */
export function InviteForm({ slot, onClose }: { slot: number; onClose: () => void }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const existing = useStore((s) => s.guests.find((g) => g.slot === slot))
  const { saveGuest, removeGuest, toast, announce } = useStore.getState()
  const [name, setName] = useState(existing?.name ?? '')
  const [phone, setPhone] = useState(existing ? formatPhone(existing.phone) : '')
  const [relation, setRelation] = useState<Relation>(existing?.relation ?? 'mother')
  const [category, setCategory] = useState<GuestCategory>(existing?.category ?? 'family')
  const [age, setAge] = useState(!!existing)
  const [note, setNote] = useState(existing?.note ?? '')
  const [tried, setTried] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  const id = useId()
  const color = ENVELOPE_COLORS[slot]

  useEffect(() => {
    head.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const digits = normalizePhone(phone)
  const errors = {
    name: !name.trim() ? t(lang, 'errName') : null,
    phone: !digits ? t(lang, 'errPhone') : null,
    age: !age ? t(lang, 'errAge') : null,
  }
  const valid = !errors.name && !errors.phone && !errors.age
  const from = profile.name || (lang === 'ar' ? 'الخريج' : 'Your graduate')
  const message = useMemo(() => inviteMessage({ name: name || '…', note, category }, from, lang), [name, note, category, from, lang])

  const build = (sent: boolean): Guest => ({
    slot,
    name: name.trim().slice(0, NAME_MAX),
    phone: digits!,
    relation,
    category,
    note: note.trim().slice(0, NOTE_MAX),
    sentAt: sent ? new Date().toISOString() : (existing?.sentAt ?? null),
  })

  const submit = (sent: boolean) => {
    setTried(true)
    if (!valid) {
      const first = !errors.name ? (!errors.phone ? `${id}-age` : `${id}-phone`) : `${id}-name`
      document.getElementById(first)?.focus()
      return
    }
    const g = build(sent)
    saveGuest(g)
    if (sent) {
      // the user's own action: opens WhatsApp with the message pre-filled; nothing is sent automatically
      window.open(`https://wa.me/${g.phone}?text=${encodeURIComponent(inviteMessage(g, from, lang))}`, '_blank', 'noopener')
      toast(t(lang, 'inviteSentToast', { name: g.name }))
      announce(t(lang, 'inviteSentToast', { name: g.name }))
    } else toast(t(lang, 'inviteSavedToast'))
    onClose()
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      toast(t(lang, 'inviteCopied'))
    } catch {
      /* clipboard blocked: the preview text is still selectable */
    }
  }

  const err = (k: keyof typeof errors) =>
    tried && errors[k] ? (
      <span className="letter__err" id={`${id}-${k}-err`} role="alert">
        {errors[k]}
      </span>
    ) : null

  return (
    <section className="letter" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} style={{ ['--env' as string]: color.paper }}>
      <div className="letter__paper">
        <header className="ihero">
          <span className="ihero__confetti" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ ['--i' as string]: i }} />
            ))}
          </span>
          <TowerSilhouette />
          <span className="ihero__seal" aria-hidden="true">
            <Icon name="cap" size={22} />
            <b>57</b>
          </span>
          <div className="ihero__txt">
            <span className="ihero__eyebrow">{t(lang, 'uniName')}</span>
            <h2 id={`${id}-title`} ref={head} tabIndex={-1}>
              {t(lang, 'inviteFormTitle')}
            </h2>
            <span className="ihero__sub">
              {t(lang, 'inviteSlot', { n: slot + 1 })} · {t(lang, 'inviteFormSub')}
            </span>
          </div>
          <button type="button" className="icon-btn ihero__close" onClick={onClose} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        </header>

        {/* the invitation card, filling in live as the graduate types */}
        <figure className="icard" aria-label={t(lang, 'cardLive')}>
          <span className="icard__corner icard__corner--a" aria-hidden="true" />
          <span className="icard__corner icard__corner--b" aria-hidden="true" />
          <figcaption className="icard__eyebrow">KFUPM · {t(lang, 'batch')}</figcaption>
          <p className="icard__by">{t(lang, profile.gender === 'female' ? 'cardByFemale' : 'cardByMale', { name: from })}</p>
          <p className={`icard__guest${name.trim() ? '' : ' is-ph'}`}>{name.trim() || t(lang, 'cardGuestPh')}</p>
          <p className="icard__to">{t(lang, 'cardTo')}</p>
          <div className="icard__rule" aria-hidden="true">
            <span />
          </div>
          <p className="icard__meta">
            <span>
              <Icon name="clock" size={15} /> {fmtDate(CEREMONY_AT, lang)}
            </span>
            <span>
              <Icon name="pin" size={15} /> {guestGate(category, lang)}
            </span>
          </p>
          {note.trim() && <blockquote className="icard__note">{note.trim()}</blockquote>}
        </figure>

        <h3 className="letter__section">{t(lang, 'cardDetails')}</h3>
        <form
          className="letter__form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit(true)
          }}
        >
          <label className="field" htmlFor={`${id}-name`}>
            <span>{t(lang, 'guestName')}</span>
            <input
              id={`${id}-name`}
              value={name}
              maxLength={NAME_MAX}
              autoComplete="name"
              placeholder={t(lang, 'guestNamePh')}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={tried && !!errors.name}
              aria-describedby={tried && errors.name ? `${id}-name-err` : undefined}
            />
            {err('name')}
          </label>

          <label className="field" htmlFor={`${id}-phone`}>
            <span>{t(lang, 'guestPhone')}</span>
            <input
              id={`${id}-phone`}
              value={phone}
              inputMode="tel"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              placeholder="05X XXX XXXX"
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => digits && setPhone(formatPhone(digits))}
              aria-invalid={tried && !!errors.phone}
              aria-describedby={`${id}-phone-hint${tried && errors.phone ? ` ${id}-phone-err` : ''}`}
            />
            <small id={`${id}-phone-hint`} className="muted">
              {t(lang, 'guestPhoneHint')}
            </small>
            {err('phone')}
          </label>

          <fieldset className="field">
            <legend>{t(lang, 'guestCategory')}</legend>
            <div className="seg">
              {CATEGORIES.map((c) => (
                <label key={c} className={`seg__opt${category === c ? ' is-on' : ''}`}>
                  <input type="radio" name={`${id}-cat`} value={c} checked={category === c} onChange={() => setCategory(c)} />
                  {t(lang, `cat_${c}`)}
                </label>
              ))}
            </div>
            <small className="letter__gate">
              <Icon name="pin" size={16} /> {t(lang, 'guestGate', { gate: guestGate(category, lang) })}
            </small>
          </fieldset>

          <label className="check" htmlFor={`${id}-age`}>
            <input id={`${id}-age`} type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} aria-invalid={tried && !!errors.age} />
            <span>{t(lang, 'guestAge')}</span>
          </label>
          {err('age')}

          <details className="letter__preview" open={!!existing?.note}>
            <summary>{t(lang, 'guestMore')}</summary>
          <label className="field" htmlFor={`${id}-rel`}>
            <span>{t(lang, 'guestRelation')}</span>
            <select id={`${id}-rel`} value={relation} onChange={(e) => setRelation(e.target.value as Relation)}>
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(lang, `rel_${r}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="field" htmlFor={`${id}-note`}>
            <span>
              {t(lang, 'guestNote')} <small className="muted">{note.length}/{NOTE_MAX}</small>
            </span>
            <textarea id={`${id}-note`} rows={3} value={note} maxLength={NOTE_MAX} placeholder={t(lang, 'guestNotePh')} onChange={(e) => setNote(e.target.value)} />
          </label>

          </details>

          <details className="letter__preview">
            <summary>{t(lang, 'invitePreview')}</summary>
            <pre>{message}</pre>
            <button type="button" className="btn btn--ghost" onClick={copy}>
              <Icon name="link" size={18} /> {t(lang, 'inviteCopy')}
            </button>
          </details>

          <p className="fine">{t(lang, 'inviteDemo')}</p>

          <div className="letter__actions">
            <button type="submit" className="btn btn--send btn--wide">
              <Icon name="send" /> {t(lang, 'inviteSend')}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => submit(false)}>
              {t(lang, 'inviteSave')}
            </button>
            {existing && (
              <button
                type="button"
                className="btn btn--danger-ghost"
                onClick={() => {
                  removeGuest(slot)
                  onClose()
                }}
              >
                {t(lang, 'inviteRemove')}
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  )
}

/** A simplified silhouette of the KFUPM water tower, the campus landmark. */
function TowerSilhouette() {
  return (
    <svg className="ihero__tower" viewBox="0 0 80 160" aria-hidden="true" focusable="false">
      <path d="M37 160 L38.5 62 L41.5 62 L43 160 Z" />
      <path d="M24 62 Q40 70 56 62 L52 50 Q40 56 28 50 Z" />
      <ellipse cx="40" cy="48" rx="13" ry="5" />
      <path d="M36 48 L37 30 L43 30 L44 48 Z" />
      <path d="M33 30 Q40 18 47 30 Z" />
      <rect x="39.3" y="6" width="1.4" height="14" />
      <path d="M30 160 L35 120 L45 120 L50 160 Z" opacity=".55" />
    </svg>
  )
}
