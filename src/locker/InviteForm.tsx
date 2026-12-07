import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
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
    <section className="letter" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} style={{ ['--seal' as string]: color.paper }}>
      <div className="letter__paper">
        <header className="letter__head">
          <span className="letter__seal" aria-hidden="true">
            57
          </span>
          <div>
            <h2 id={`${id}-title`} ref={head} tabIndex={-1}>
              {t(lang, 'inviteFormTitle')} · {slot === 2 ? t(lang, 'inviteExtra') : t(lang, 'inviteSlot', { n: slot + 1 })}
            </h2>
            <p className="muted">{t(lang, 'inviteFormSub')}</p>
          </div>
          <button type="button" className="icon-btn icon-btn--flat letter__close" onClick={onClose} aria-label={t(lang, 'close')}>
            <Icon name="close" />
          </button>
        </header>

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

          <label className="field" htmlFor={`${id}-note`}>
            <span>
              {t(lang, 'guestNote')} <small className="muted">{note.length}/{NOTE_MAX}</small>
            </span>
            <textarea id={`${id}-note`} rows={3} value={note} maxLength={NOTE_MAX} placeholder={t(lang, 'guestNotePh')} onChange={(e) => setNote(e.target.value)} />
          </label>

          <details className="letter__preview">
            <summary>{t(lang, 'invitePreview')}</summary>
            <pre>{message}</pre>
            <button type="button" className="btn btn--ghost" onClick={copy}>
              <Icon name="link" size={18} /> {t(lang, 'inviteCopy')}
            </button>
          </details>

          <p className="fine">{t(lang, 'inviteDemo')}</p>

          <div className="letter__actions">
            <button type="submit" className="btn btn--primary btn--wide">
              <Icon name="check" /> {t(lang, 'inviteSend')}
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => submit(false)}>
              {t(lang, 'inviteSave')}
            </button>
            {existing && (
              <button
                type="button"
                className="btn btn--ghost btn--danger"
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
