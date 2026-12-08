import { useEffect, useMemo, useState, type Ref } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { CEREMONY_AT, STATIONS, nowMs } from '../logic/stations'
import { CAL_ITEMS, eventStatus } from '../logic/events'
import { COLLEGES } from '../data/colleges'
import { Icon } from './Icon'

/**
 * The one header every tab shows: picture (opens the menu), name, college, countdown and progress,
 * and a bell when a mission is urgent. Name and college stay visible on every screen (brief, p. 7).
 */
export function AppHeader({ ref, className = '' }: { ref?: Ref<HTMLElement>; className?: string }) {
  const lang = useStore((s) => s.settings.lang)
  const profile = useStore((s) => s.profile)!
  const completed = useStore((s) => s.completed)
  const dateOverride = useStore((s) => s.dateOverride)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 60_000)
    return () => clearInterval(id)
  }, [])

  const now = useMemo(() => nowMs(dateOverride), [dateOverride, tick])
  const days = Math.ceil((CEREMONY_AT - now) / 86_400_000)
  const countdown = days > 0 ? t(lang, 'countdown', { d: days }) : days === 0 ? t(lang, 'countdownToday') : t(lang, 'countdownPast')
  const done = completed.filter((c) => STATIONS.some((s) => s.id === c)).length
  const attention = CAL_ITEMS.filter((i) => eventStatus(i, now, completed) === 'urgent')
  const firstName = profile.name.trim().split(/\s+/)[0]
  const college = COLLEGES[profile.college]
  const avatar = profile.gender === 'female' ? '/img/avatar-female.jpg' : '/img/avatar-male.jpg'

  return (
    <header className={`apphead ${className}`} ref={ref}>
      <button type="button" className="apphead__who" onClick={() => useStore.getState().setMenuOpen(true)} aria-haspopup="dialog" title={t(lang, 'menu')}>
        <span className="menu-avatar">
          <img className="apphead__avatar" src={avatar} alt="" width={40} height={40} style={{ borderColor: college.color }} />
          <span className="menu-badge" aria-hidden="true">
            <Icon name="menu" size={11} />
          </span>
        </span>
        <span className="sr-only">{t(lang, 'menu')}: </span>
        <span className="apphead__txt">
          <span className="apphead__hi">
            {firstName ? (
              <>
                {t(lang, 'hiWord')} <b>{firstName}</b>
              </>
            ) : (
              t(lang, 'hiNoName')
            )}
          </span>
          <span className="apphead__college">{college[lang === 'ar' ? 'ar' : 'en']}</span>
          <span className="apphead__meta">
            <span className="progress" aria-hidden="true">
              <span style={{ width: `${(done / STATIONS.length) * 100}%` }} />
            </span>
            <span>
              {t(lang, 'progressDone', { n: done, total: STATIONS.length })} · {countdown}
            </span>
          </span>
        </span>
      </button>
      {/* the bell shows only when there is something to open; it opens it on the calendar */}
      {attention.length > 0 && (
        <button type="button" className="apphead__bell" aria-label={t(lang, 'notifications', { n: attention.length })} onClick={() => useStore.getState().openEvent(attention[0].id)}>
          <Icon name="bell" />
          <span className="apphead__dot" aria-hidden="true" />
        </button>
      )}
    </header>
  )
}
