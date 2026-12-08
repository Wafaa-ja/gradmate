import { useEffect, useState } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { Icon } from '../ui/Icon'
import { useNotify, type NoticeKind } from './notify'
import './notice.css'

const ICON: Record<NoticeKind, string> = { stadium: 'flag', bus: 'bus', gate: 'gate', seat: 'seat' }
const SHOW_MS = 9000

/** Phone-style banner that drops in from the top; tap «اعرض الطريق» to jump to the map. */
export function NoticePopup() {
  const lang = useStore((s) => s.settings.lang)
  const notice = useNotify((s) => s.current)
  const dismiss = useNotify((s) => s.dismiss)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!notice) return
    setLeaving(false)
    const a = setTimeout(() => setLeaving(true), SHOW_MS)
    const b = setTimeout(dismiss, SHOW_MS + 300)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [notice, dismiss])

  if (!notice) return null
  const close = () => {
    setLeaving(true)
    setTimeout(dismiss, 300)
  }
  const open = () => {
    const s = useStore.getState()
    s.setMenuOpen(false)
    s.setTab(notice.tab)
    close()
  }

  return (
    <div className={`notice${leaving ? ' is-leaving' : ''}`} role="alert" key={notice.id}>
      <span className="notice__icon" aria-hidden="true">
        <Icon name={ICON[notice.kind]} size={22} />
      </span>
      <div className="notice__text">
        <p className="notice__app">
          {t(lang, 'noticeApp')} · {t(lang, 'noticeNow')}
        </p>
        <strong>{notice.title[lang]}</strong>
        <p>{notice.body[lang]}</p>
        <button type="button" className="notice__go" onClick={open}>
          <Icon name="map" size={16} /> {t(lang, 'noticeOpen')}
        </button>
      </div>
      <button type="button" className="notice__x" onClick={close} aria-label={t(lang, 'close')}>
        <Icon name="close" size={16} />
      </button>
      <span className="notice__timer" style={{ animationDuration: `${SHOW_MS}ms` }} aria-hidden="true" />
    </div>
  )
}
