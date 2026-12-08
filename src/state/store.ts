import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { NODES } from '../data/campus'
import stationsFile from '../data/stations.json'
import type { CollegeCode, DegreeLevel, Gender, Lang } from '../data/types'
import { sanitizeGuests, type Guest } from '../logic/invites'

/**
 * Application state.
 * Persisted: profile, completed stations, collected items, settings, a valid navigation
 * checkpoint (a graph node id) and the optional date override.
 * NOT persisted: anything that changes per frame (position, speed, camera). Those live in the
 * navigator runtime (src/nav/navigator.ts) and are never written to storage.
 */

export const SAVE_VERSION = 2
export const SAVE_KEY = 'gradmate-save'

export interface Profile {
  name: string
  gender: Gender
  college: CollegeCode
  degree: DegreeLevel
  /** id of the sample graduate whose seat/ticket data is used (mock_graduates.json) */
  graduateId: string | null
  /** lives in KFUPM housing — from the KFUPM portal record; decides the ceremony-day route */
  resident: boolean
}

export type MotionPref = 'system' | 'reduce' | 'full'
export type Quality = 'auto' | 'high' | 'low'

export interface Settings {
  lang: Lang
  motion: MotionPref
  quality: Quality
  sound: boolean
  fastWalk: boolean
  /** demo: open received letters before ceremony day */
  openLettersEarly: boolean
}

/** Bottom navigation: the Events calendar or the 3D campus journey. Not persisted. */
export type AppTab = 'events' | 'map' | 'closet'

/** Ceremony-day run-through (src/logic/dayPlayer.ts). Transient. */
export interface DayUi {
  step: number
  playing: boolean
  lineId: string
  lineColor: string
  finished: boolean
}

export type NavStatus = 'idle' | 'planning' | 'moving' | 'arrived' | 'stopped' | 'unreachable'

export interface Toast {
  id: number
  text: string
}

interface Persisted {
  profile: Profile | null
  completed: string[]
  collected: string[]
  settings: Settings
  checkpoint: string | null
  dateOverride: string | null
  /** personal invitations prepared in the locker */
  guests: Guest[]
}

interface Transient {
  destStationId: string | null
  destLabel: string | null
  navStatus: NavStatus
  follow: boolean
  sheetStationId: string | null
  listOpen: boolean
  menuOpen: boolean
  /** the "send a letter" page is open */
  lettersOpen: boolean
  toasts: Toast[]
  announcement: string
  inStadium: boolean
  celebrate: number
  webglFailed: boolean
  stadiumFallback: boolean
  tab: AppTab
  /** the item that was just added to the locker (animated in once) */
  lockerNew: string | null
  day: DayUi | null
  /** the calendar item whose sheet is open (the header's bell can open one from any tab) */
  eventOpenId: string | null
}

interface Actions {
  setProfile: (p: Profile) => void
  resetProfile: () => void
  toggleComplete: (stationId: string, item?: string) => void
  setSettings: (s: Partial<Settings>) => void
  setCheckpoint: (node: string) => void
  setDateOverride: (iso: string | null) => void
  setNav: (patch: Partial<Pick<Transient, 'destStationId' | 'destLabel' | 'navStatus'>>) => void
  setFollow: (f: boolean) => void
  openSheet: (id: string | null) => void
  setListOpen: (o: boolean) => void
  setMenuOpen: (o: boolean) => void
  setLettersOpen: (o: boolean) => void
  toast: (text: string) => void
  dismissToast: (id: number) => void
  announce: (text: string) => void
  setInStadium: (v: boolean) => void
  setWebglFailed: (v: boolean) => void
  setStadiumFallback: (v: boolean) => void
  setTab: (tab: AppTab) => void
  openLocker: (focusItem?: string | null) => void
  saveGuest: (g: Guest) => void
  removeGuest: (slot: number) => void
  setDay: (d: DayUi | null) => void
  /** opens a calendar item's sheet, switching to the calendar; null closes it */
  openEvent: (id: string | null) => void
}

export type State = Persisted & Transient & Actions

export const DEFAULT_SETTINGS: Settings = {
  lang: 'ar',
  motion: 'system',
  quality: 'auto',
  sound: false,
  fastWalk: false,
  openLettersEarly: false,
}

const DEFAULT_PERSISTED: Persisted = {
  profile: null,
  completed: [],
  collected: [],
  settings: DEFAULT_SETTINGS,
  checkpoint: null,
  dateOverride: null,
  guests: [],
}

/** localStorage wrapper that never throws (private mode, quota, disabled storage, bad JSON). */
const memory = new Map<string, string>()
export const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return window.localStorage.getItem(k)
    } catch {
      return memory.get(k) ?? null
    }
  },
  setItem: (k, v) => {
    try {
      window.localStorage.setItem(k, v)
    } catch {
      memory.set(k, v)
    }
  },
  removeItem: (k) => {
    try {
      window.localStorage.removeItem(k)
    } catch {
      memory.delete(k)
    }
  },
}

const GENDERS = ['male', 'female']
const COLLEGE_CODES = ['CCM', 'CEP', 'CCH', 'KBS', 'CPG', 'CDB']
const DEGREES = ['bachelor', 'graduate']
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const STATION_IDS = new Set((stationsFile as { stations: { id: string }[] }).stations.map((s) => s.id))
const ITEM_IDS = new Set(['gown', 'invitations', 'certificate'])

/** Validates (and repairs) anything loaded from storage. Unknown/invalid fields fall back to defaults. */
export function sanitize(raw: unknown): Persisted {
  const out: Persisted = { ...DEFAULT_PERSISTED, settings: { ...DEFAULT_SETTINGS } }
  if (!raw || typeof raw !== 'object') return out
  const r = raw as Record<string, unknown>
  const p = r.profile as Record<string, unknown> | null | undefined
  if (
    p &&
    typeof p === 'object' &&
    typeof p.name === 'string' &&
    GENDERS.includes(p.gender as string) &&
    COLLEGE_CODES.includes(p.college as string) &&
    DEGREES.includes(p.degree as string)
  ) {
    out.profile = {
      name: p.name.slice(0, 80),
      gender: p.gender as Gender,
      college: p.college as CollegeCode,
      degree: p.degree as DegreeLevel,
      graduateId: typeof p.graduateId === 'string' ? p.graduateId : null,
      resident: p.resident === true,
    }
  }
  // the certificate station became the ceremony station: keep old saves' progress
  if (isStrArr(r.completed)) out.completed = [...new Set(r.completed.map((id) => (id === 'certificate' ? 'ceremony' : id)))].filter((id) => STATION_IDS.has(id))
  if (isStrArr(r.collected)) out.collected = [...new Set(r.collected)].filter((id) => ITEM_IDS.has(id))
  const s = r.settings as Record<string, unknown> | undefined
  if (s && typeof s === 'object') {
    if (s.lang === 'ar' || s.lang === 'en') out.settings.lang = s.lang
    if (s.motion === 'system' || s.motion === 'reduce' || s.motion === 'full') out.settings.motion = s.motion
    if (s.quality === 'auto' || s.quality === 'high' || s.quality === 'low') out.settings.quality = s.quality
    if (typeof s.sound === 'boolean') out.settings.sound = s.sound
    if (typeof s.fastWalk === 'boolean') out.settings.fastWalk = s.fastWalk
    if (typeof s.openLettersEarly === 'boolean') out.settings.openLettersEarly = s.openLettersEarly
  }
  // the checkpoint must be a node that still exists in the current map
  if (typeof r.checkpoint === 'string' && NODES[r.checkpoint]) out.checkpoint = r.checkpoint
  if (typeof r.dateOverride === 'string' && !Number.isNaN(Date.parse(r.dateOverride))) out.dateOverride = r.dateOverride
  out.guests = sanitizeGuests(r.guests)
  return out
}

/** Migrates older save formats. v1 (pre-release) stored `done` instead of `completed`. */
export function migrate(persisted: unknown, version: number): Persisted {
  const r = (persisted ?? {}) as Record<string, unknown>
  if (version < 2 && Array.isArray(r.done)) r.completed = r.done
  return sanitize(r)
}

let toastId = 1

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...DEFAULT_PERSISTED,
      destStationId: null,
      destLabel: null,
      navStatus: 'idle',
      follow: true,
      sheetStationId: null,
      listOpen: false,
      menuOpen: false,
      lettersOpen: false,
      toasts: [],
      announcement: '',
      inStadium: false,
      celebrate: 0,
      webglFailed: false,
      stadiumFallback: false,
      tab: 'events',
      lockerNew: null,
      day: null,
      eventOpenId: null,

      // the calendar is the home page: every sign-in starts there
      setProfile: (profile) => set({ profile, tab: 'events' }),
      resetProfile: () => set({ profile: null, completed: [], collected: [], checkpoint: null, guests: [], tab: 'events' }),
      toggleComplete: (stationId, item) => {
        const { completed, collected } = get()
        if (completed.includes(stationId)) {
          set({ completed: completed.filter((c) => c !== stationId) })
        } else {
          set({
            completed: [...completed, stationId],
            collected: item && !collected.includes(item) ? [...collected, item] : collected,
            lockerNew: item && !collected.includes(item) ? item : get().lockerNew,
            celebrate: get().celebrate + 1,
          })
        }
      },
      setSettings: (s) => set({ settings: { ...get().settings, ...s } }),
      setCheckpoint: (checkpoint) => set({ checkpoint }),
      setDateOverride: (dateOverride) => set({ dateOverride }),
      setNav: (patch) => set(patch),
      setFollow: (follow) => set({ follow }),
      openSheet: (sheetStationId) => set({ sheetStationId }),
      setListOpen: (listOpen) => set({ listOpen }),
      setMenuOpen: (menuOpen) => set({ menuOpen }),
      setLettersOpen: (lettersOpen) => set({ lettersOpen, menuOpen: false }),
      toast: (text) => {
        const id = toastId++
        set({ toasts: [...get().toasts.slice(-2), { id, text }] })
        setTimeout(() => get().dismissToast(id), 4200)
      },
      dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
      announce: (announcement) => set({ announcement }),
      setInStadium: (inStadium) => set({ inStadium }),
      setWebglFailed: (webglFailed) => set({ webglFailed }),
      setStadiumFallback: (stadiumFallback) => set({ stadiumFallback }),
      // leaving the closet ends the "new item" highlight
      setTab: (tab) => set({ tab, lockerNew: get().tab === 'closet' && tab !== 'closet' ? null : get().lockerNew }),
      openLocker: (focusItem = null) =>
        set({ tab: 'closet', lockerNew: focusItem ?? get().lockerNew, sheetStationId: null, listOpen: false, menuOpen: false }),
      saveGuest: (g) => set({ guests: [...get().guests.filter((x) => x.slot !== g.slot), g].sort((a, b) => a.slot - b.slot) }),
      removeGuest: (slot) => set({ guests: get().guests.filter((x) => x.slot !== slot) }),
      setDay: (day) => set({ day }),
      openEvent: (eventOpenId) => {
        if (eventOpenId) get().setTab('events')
        set({ eventOpenId, menuOpen: false })
      },
    }),
    {
      name: SAVE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => ({
        ...safeStorage,
        getItem: (k: string) => {
          const v = safeStorage.getItem(k) as string | null
          if (v == null) return null
          try {
            JSON.parse(v)
            return v
          } catch {
            // corrupted save: discard it rather than crash
            safeStorage.removeItem(k)
            return null
          }
        },
      })),
      partialize: (s): Persisted => ({
        profile: s.profile,
        completed: s.completed,
        collected: s.collected,
        settings: s.settings,
        checkpoint: s.checkpoint,
        dateOverride: s.dateOverride,
        guests: s.guests,
      }),
      migrate: (p, v) => migrate(p, v) as unknown as State,
      merge: (persisted, current) => ({ ...current, ...sanitize(persisted) }),
    },
  ),
)
