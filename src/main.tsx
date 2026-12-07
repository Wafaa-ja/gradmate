import './stadium/stadium.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/ibm-plex-sans-arabic/300.css'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import './styles.css'
import './fonts.css'
import './ui/events/events.css'
import './glass.css'
import { installGestureTracker } from './logic/gesture'
import { walker } from './nav/navigator'
import { useStore } from './state/store'
import { App } from './ui/App'
import { saveForOffline } from './logic/offline'

installGestureTracker()
saveForOffline()
// the persisted store hydrates synchronously from localStorage; spawn at the saved checkpoint
walker.init(useStore.getState().checkpoint)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
