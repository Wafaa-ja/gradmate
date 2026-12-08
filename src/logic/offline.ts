import { useStore } from '../state/store'
import { t } from '../i18n/strings'

/** Is a copy of the app stored on this device? Only the built app has one (not the dev server). */
export const hasOfflineCopy = () => typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller

export function saveForOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const first = !navigator.serviceWorker.controller
  navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      if (first) useStore.getState().toast(t(useStore.getState().settings.lang, 'offlineReady'))
    })
    .catch((e) => console.warn('[GradMate] offline copy not saved', e))
}
