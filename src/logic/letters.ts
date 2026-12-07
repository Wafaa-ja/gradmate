/**
 * "رسائل بترولية": short congratulation letters sent to a graduate and kept in their locker.
 *
 * Demo storage is localStorage, so sender and graduate must use the same browser. The exported
 * functions are the whole API: a real backend can replace their bodies (and make them async)
 * without the screens knowing how letters are stored. There is no real authentication, and the
 * rate limit below is a courtesy only; a server must enforce both.
 */
import type { Graduate } from '../data/types'
import { safeStorage } from '../state/store'
import { GRADUATES } from './stations'

export const LETTER_MAX = 500
export const NAME_MAX = 60
export const RATE_LIMIT_MS = 60_000
export const LETTERS_KEY = 'gradmate-letters'

export const LETTER_STYLES = ['turquoise', 'beige', 'green', 'night'] as const
export type LetterStyle = (typeof LETTER_STYLES)[number]

export interface Sender {
  id: string
  name: string
}

export interface Letter {
  id: string
  graduateId: string
  senderId: string
  senderName: string
  text: string
  style: LetterStyle
  sentAt: number
  hidden: boolean
}

export interface Draft {
  graduateId: string
  senderId: string
  senderName: string
  text: string
  style: LetterStyle
}

export type SendError = 'noSender' | 'noName' | 'noRecipient' | 'empty' | 'tooLong' | 'rateLimited'
export type SendResult = { ok: true; letter: Letter } | { ok: false; error: SendError; retryInMs?: number }

interface Box {
  letters: Letter[]
  /** "senderId|graduateId" → time of the last letter; survives the graduate deleting it */
  lastSent: Record<string, number>
  sender: Sender | null
}

/** Makes Arabic names comparable: alef/hamza forms, ة/ه, ى/ي, diacritics, tatweel and spacing. */
export function normalizeArabic(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Graduates whose name contains every word typed. "عبدالله" also finds "عبد الله". */
export function searchGraduates(query: string, limit = 8): Graduate[] {
  const q = normalizeArabic(query)
  if (q.length < 2) return []
  const words = q.split(' ')
  const joined = q.replace(/ /g, '')
  return GRADUATES.filter((g) => {
    const name = normalizeArabic(g.name)
    return words.every((w) => name.includes(w)) || name.replace(/ /g, '').includes(joined)
  }).slice(0, limit)
}

/** KFUPM IDs: letters and digits only (e.g. s202077581). Returns null when it cannot be one. */
export function cleanSenderId(raw: string): string | null {
  const id = raw.trim().toLowerCase()
  return /^[a-z]?\d{4,12}$/.test(id) ? id : null
}

const isLetter = (v: unknown): v is Letter => {
  const l = v as Letter
  return (
    !!l &&
    [l.id, l.graduateId, l.senderId, l.senderName, l.text].every((x) => typeof x === 'string') &&
    LETTER_STYLES.includes(l.style) &&
    typeof l.sentAt === 'number'
  )
}

function read(): Box {
  const empty: Box = { letters: [], lastSent: {}, sender: null }
  try {
    const raw = JSON.parse((safeStorage.getItem(LETTERS_KEY) as string | null) ?? 'null') as Partial<Box> | null
    if (!raw) return empty
    return {
      letters: Array.isArray(raw.letters) ? raw.letters.filter(isLetter) : [],
      lastSent: raw.lastSent && typeof raw.lastSent === 'object' ? raw.lastSent : {},
      sender: raw.sender && typeof raw.sender.id === 'string' && typeof raw.sender.name === 'string' ? raw.sender : null,
    }
  } catch {
    return empty // corrupted: start clean rather than crash
  }
}

const write = (box: Box) => void safeStorage.setItem(LETTERS_KEY, JSON.stringify(box))

export const getSender = (): Sender | null => read().sender
export const setSender = (sender: Sender | null): void => write({ ...read(), sender })

export function sendLetter(draft: Draft, now = Date.now()): SendResult {
  const senderId = cleanSenderId(draft.senderId)
  const senderName = draft.senderName.trim().slice(0, NAME_MAX)
  const text = draft.text.trim()
  if (!senderId) return { ok: false, error: 'noSender' }
  if (!senderName) return { ok: false, error: 'noName' }
  if (!GRADUATES.some((g) => g.graduate_id === draft.graduateId)) return { ok: false, error: 'noRecipient' }
  if (!text) return { ok: false, error: 'empty' }
  if (text.length > LETTER_MAX) return { ok: false, error: 'tooLong' }

  const box = read()
  const key = `${senderId}|${draft.graduateId}`
  const wait = (box.lastSent[key] ?? -Infinity) + RATE_LIMIT_MS - now
  if (wait > 0) return { ok: false, error: 'rateLimited', retryInMs: wait }

  const letter: Letter = {
    id: `L${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    graduateId: draft.graduateId,
    senderId,
    senderName,
    text,
    style: LETTER_STYLES.includes(draft.style) ? draft.style : LETTER_STYLES[0],
    sentAt: now,
    hidden: false,
  }
  write({ letters: [...box.letters, letter], lastSent: { ...box.lastSent, [key]: now }, sender: { id: senderId, name: senderName } })
  return { ok: true, letter }
}

/** A graduate's letters, newest first. Hidden ones are left out unless asked for. */
export function listLetters(graduateId: string, { hidden = false } = {}): Letter[] {
  return read()
    .letters.filter((l) => l.graduateId === graduateId && !!l.hidden === hidden)
    .reverse() // same-millisecond letters: the later one still comes first
    .sort((a, b) => b.sentAt - a.sentAt)
}

export function hideLetter(id: string, hidden = true): void {
  const box = read()
  write({ ...box, letters: box.letters.map((l) => (l.id === id ? { ...l, hidden } : l)) })
}

export function deleteLetter(id: string): void {
  const box = read()
  write({ ...box, letters: box.letters.filter((l) => l.id !== id) })
}
