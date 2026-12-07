import { useSyncExternalStore } from 'react'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { hasOfflineCopy } from '../logic/offline'

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function OfflineBanner() {
  const lang = useStore((s) => s.settings.lang)
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  if (online) return null
  return (
    <div className="offline" role="status">
      {t(lang, hasOfflineCopy() ? 'offline' : 'offlineNoCopy')}
    </div>
  )
}
