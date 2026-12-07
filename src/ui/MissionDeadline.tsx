import type { Lang, Station } from '../data/types'
import { t } from '../i18n/strings'
import { daysToClose, missionIcs } from '../logic/ics'
import { Icon } from './Icon'

export function closingText(station: Station, now: number, lang: Lang): string | null {
  const days = daysToClose(station, now)
  return days === null ? null : t(lang, days === 1 ? 'closesSoonDay' : days === 2 ? 'closesSoonTwo' : 'closesSoon', { n: days })
}

/** "Closes in 2 days", only for an open mission that is not done yet. */
export function ClosingSoon({ station, now, done, lang }: { station: Station; now: number; done: boolean; lang: Lang }) {
  const text = done ? null : closingText(station, now, lang)
  if (!text) return null
  return (
    <p className="deadline-soon">
      <Icon name="alert" size={16} /> {text}
    </p>
  )
}

/** Hands the phone a calendar file; nothing is added until the user opens it. */
export function AddToCalendar({ station, title, location, now, lang }: { station: Station; title: string; location: string; now: number; lang: Lang }) {
  const save = () => {
    const ics = missionIcs(station, title, t(lang, 'icsDeadline', { title }), location, now)
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `gradmate-${station.id}.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <button type="button" className="btn btn--ghost btn--sm deadline-add" onClick={save}>
      <Icon name="clock" size={16} /> {t(lang, 'addToPhone')}
    </button>
  )
}
