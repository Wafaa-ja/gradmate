import { create } from 'zustand'
import type { AppTab } from '../state/store'

/**
 * Pop-up notifications ("go to the stadium now"). For the demo they are sent from the menu; later
 * the same `notify()` is called by scheduled ceremony-day reminders or by a push service
 * (Firebase / OneSignal) without changing the pop-up.
 */
export type NoticeKind = 'stadium' | 'bus' | 'gate' | 'seat'
export interface Notice {
  id: number
  kind: NoticeKind
  title: { ar: string; en: string }
  body: { ar: string; en: string }
  /** where the action button takes the graduate */
  tab: AppTab
}

export const DEMO_NOTICES: Omit<Notice, 'id'>[] = [
  {
    kind: 'stadium',
    title: { ar: 'توجّه الآن إلى الملعب', en: 'Head to the stadium now' },
    body: { ar: 'يبدأ دخول الخريجين خلال 15 دقيقة من البوابة 3.', en: 'Graduates start entering through Gate 3 in 15 minutes.' },
    tab: 'map',
  },
  {
    kind: 'bus',
    title: { ar: 'حافلتك تنطلق بعد 10 دقائق', en: 'Your bus leaves in 10 minutes' },
    body: { ar: 'كن عند الموقف الآن، الحافلة تتجه إلى مبنى 60.', en: 'Be at the stop now; the bus goes to Building 60.' },
    tab: 'map',
  },
  {
    kind: 'seat',
    title: { ar: 'خذ مقعدك', en: 'Take your seat' },
    body: { ar: 'تبدأ المسيرة قريبًا. مقعدك محدد على الخريطة.', en: 'The procession starts soon. Your seat is marked on the map.' },
    tab: 'map',
  },
]

interface NotifyState {
  current: Notice | null
  show: (n: Omit<Notice, 'id'>) => void
  dismiss: () => void
}

let next = 1
export const useNotify = create<NotifyState>((set) => ({
  current: null,
  show: (n) => set({ current: { ...n, id: next++ } }),
  dismiss: () => set({ current: null }),
}))

/** Show a pop-up; also a system notification when the app is in the background and allowed. */
export function notify(n: Omit<Notice, 'id'>, lang: 'ar' | 'en') {
  useNotify.getState().show(n)
  navigator.vibrate?.([120, 60, 120])
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
    try {
      new Notification(n.title[lang], { body: n.body[lang], icon: '/favicon.svg', tag: n.kind })
    } catch {
      /* some mobile browsers only allow notifications from a service worker */
    }
  }
}
