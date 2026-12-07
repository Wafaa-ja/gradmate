import { fmtDate, t } from '../i18n/strings'
import type { Lang } from '../data/types'
import type { LetterStyle } from '../logic/letters'

/** The letter itself, in one of the preset KFUPM-colour styles. Used for the preview and the locker. */
export function LetterCard({ lang, style, text, from, to, sentAt }: { lang: Lang; style: LetterStyle; text: string; from: string; to: string; sentAt?: number }) {
  return (
    <figure className={`plcard plcard--${style}`}>
      <figcaption className="plcard__eyebrow">
        {t(lang, 'plTitle')} · {t(lang, 'batch')}
      </figcaption>
      <p className="plcard__to">{t(lang, 'plTo', { name: to })}</p>
      <blockquote className="plcard__text" dir="auto">
        {text}
      </blockquote>
      <p className="plcard__from">{t(lang, 'plFrom', { name: from })}</p>
      {sentAt !== undefined && <p className="plcard__date">{fmtDate(sentAt, lang, false)}</p>}
    </figure>
  )
}
