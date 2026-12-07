import { walker } from '../nav/navigator'
import { useStore } from '../state/store'
import { t } from '../i18n/strings'
import { dayPlayer } from './dayPlayer'

/**
 * Selecting a station, from a map marker, the station list, or the sheet's "Walk here" button.
 * One entry point, so every path behaves the same:
 *  - online step → open its sheet, no walking
 *  - physical place → walk there (or reroute from the current position); the sheet opens on
 *    arrival, and the station is NOT auto-completed
 *  - repeated taps on the current destination are ignored (no duplicate routes)
 */
export function selectStation(id: string) {
  // a station tap ends the ceremony-day run-through and walks normally from where they were
  if (dayPlayer.active) dayPlayer.stop()
  const store = useStore.getState()
  // without a 3D map there is nothing to walk on: the list just opens the station
  if (store.webglFailed) {
    store.openSheet(id)
    return
  }
  const res = walker.goTo(id)
  if (res === 'online') {
    // invitations day: straight to the locker, where the envelopes are waiting
    if (id === 'invitations') store.openLocker()
    else store.openSheet(id)
    return
  }
  if (res === 'moving') {
    store.openSheet(null)
    store.setListOpen(false)
    return
  }
  if (res === 'unreachable') {
    store.toast(t(store.settings.lang, 'unreachable', { place: useStore.getState().destLabel ?? '' }))
    store.openSheet(id)
  }
  // 'already' → keep walking; 'here' → sheet already opened by the navigator
  if (res === 'already') store.setListOpen(false)
}

/**
 * "View on Map" from the Events calendar: switch to the 3D tab (the scene was never unmounted,
 * so the walker and camera are exactly where they were) and hand over to selectStation, the
 * same entry point the map markers use. The walk highlights the marker and the camera follows;
 * the existing station sheet opens on arrival with the place's details.
 */
export function viewOnMap(id: string) {
  useStore.getState().setTab('map')
  selectStation(id)
}

export function skipWalking() {
  walker.skip()
}

export function stopWalking() {
  walker.stop()
}
