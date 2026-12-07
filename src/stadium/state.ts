import { create } from 'zustand'
import type { Seat } from './model'

/**
 * The seat explorer dialog. `pick` mode is used by the ceremony-day run-through: the graduate
 * chooses where to sit and confirms with "Sit here"; the chosen chair is left in `picked`.
 */
export const useStadiumView = create<{
  open: boolean
  zone: string | null
  pick: boolean
  picked: Seat | null
  show: (zone?: string) => void
  showPick: (zone?: string) => void
  confirm: (seat: Seat) => void
  close: () => void
}>((set) => ({
  open: false,
  zone: null,
  pick: false,
  picked: null,
  show: (zone) => set({ open: true, zone: zone ?? null, pick: false }),
  showPick: (zone) => set({ open: true, zone: zone ?? null, pick: true, picked: null }),
  confirm: (seat) => set({ picked: seat }),
  close: () => set({ open: false }),
}))
