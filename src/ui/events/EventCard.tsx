import type { Lang } from '../../data/types'
import { t } from '../../i18n/strings'
import type { CalItem, EventStatus } from '../../logic/events'
import { viewStation } from '../../logic/localize'
import { resolveDestination } from '../../logic/stations'
import type { Profile } from '../../state/store'
import { Icon } from '../Icon'
import { timeOnDay, windowText } from './format'

export function placeLabel(item: CalItem, lang: Lang, profile: Profile): string {
  const r = resolveDestination(item.id, profile)
  return r ? r.dest.label[lang] : t(lang, 'online')
}

interface Props {
  item: CalItem
  status: EventStatus
  lang: Lang
  profile: Profile
  /** the day being viewed; null in the Upcoming / Completed lists (shows the whole window) */
  day: string | null
  onOpen: (id: string) => void
}

/** One row of the calendar: title, then a single quiet line of kind · time · place. */
export function EventCard({ item, status, lang, profile, day, onOpen }: Props) {
  const v = viewStation(item.station, lang, profile.gender)
  const when = day ? timeOnDay(item, day, lang) : windowText(item, lang)
  const done = status === 'completed'
  const muted = done || status === 'missed'

  return (
    <li className={`erow${muted ? ' is-muted' : ''}`}>
      <button type="button" className="erow__btn" onClick={() => onOpen(item.id)} aria-haspopup="dialog">
        <span className="erow__main">
          <span className={`erow__title${done ? ' is-done' : ''}`}>{v.title}</span>
          <span className="erow__meta">
            {t(lang, item.kind === 'task' ? 'kindTask' : 'kindEvent')} · {when} · {placeLabel(item, lang, profile)}
          </span>
        </span>
        {status === 'urgent' && <span className="erow__flag">{t(lang, 'stUrgent')}</span>}
        {done && (
          <span className="erow__check" aria-label={t(lang, 'stCompleted')}>
            <Icon name="check" size={16} />
          </span>
        )}
        <span className="erow__go" aria-hidden="true">
          <Icon name="arrowNext" size={16} />
        </span>
      </button>
    </li>
  )
}
