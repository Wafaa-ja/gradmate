import { useStore, type AppTab } from '../state/store'
import { t } from '../i18n/strings'
import { Icon } from './Icon'

/** The app's only navigation: Calendar, Map, Closet. Switching never unmounts the 3D scene. */
export function TabBar() {
  const lang = useStore((s) => s.settings.lang)
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const moving = useStore((s) => s.navStatus === 'moving')
  const tabs: { id: AppTab; icon: string; label: string }[] = [
    { id: 'events', icon: 'calendar', label: t(lang, 'tabEvents') },
    { id: 'map', icon: 'map', label: t(lang, 'tabMap') },
    { id: 'closet', icon: 'locker', label: t(lang, 'tabCloset') },
  ]
  return (
    <nav className={`tabbar tabbar--${tab}`} aria-label={t(lang, 'mainNav')}>
      {tabs.map((x) => (
        <button key={x.id} type="button" className={`tabbar__btn${tab === x.id ? ' is-on' : ''}`} aria-current={tab === x.id ? 'page' : undefined} onClick={() => setTab(x.id)}>
          <Icon name={x.icon} size={22} />
          <span>{x.label}</span>
          {x.id === 'map' && moving && tab !== 'map' && <span className="tabbar__live" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  )
}
