import { beforeEach, describe, expect, it } from 'vitest'
import { safeStorage } from '../state/store'
import {
  LETTERS_KEY,
  LETTER_MAX,
  RATE_LIMIT_MS,
  deleteLetter,
  getSender,
  hideLetter,
  listLetters,
  normalizeArabic,
  searchGraduates,
  sendLetter,
  type Draft,
} from './letters'
import { GRADUATES } from './stations'

const to = GRADUATES[0].graduate_id
const draft = (patch: Partial<Draft> = {}): Draft => ({ graduateId: to, senderId: 's202012345', senderName: 'سارة', text: 'مبروك التخرج', style: 'turquoise', ...patch })

beforeEach(() => void safeStorage.removeItem(LETTERS_KEY))

describe('normalizeArabic', () => {
  it('treats the alef forms, ة/ه and ى/ي as the same letter', () => {
    expect(normalizeArabic('أإآا')).toBe('اااا')
    expect(normalizeArabic('فاطمة')).toBe(normalizeArabic('فاطمه'))
    expect(normalizeArabic('يحيى')).toBe(normalizeArabic('يحيي'))
  })

  it('drops diacritics, tatweel and extra spaces', () => {
    expect(normalizeArabic('  رَهَفْ    الخالـــدي ')).toBe('رهف الخالدي')
  })
})

describe('searchGraduates', () => {
  it('finds a graduate however the name is typed', () => {
    const ids = (q: string) => searchGraduates(q).map((g) => g.graduate_id)
    expect(ids('رهف الخالدى')).toContain(to)
    expect(ids('  رَهف ')).toContain(to)
    expect(ids('الخالدي رهف')).toContain(to)
  })

  it('needs at least two letters', () => {
    expect(searchGraduates('ر')).toEqual([])
    expect(searchGraduates('   ')).toEqual([])
  })
})

describe('letters', () => {
  it('stores the trimmed letter and the sender, newest first', () => {
    sendLetter(draft({ text: '  الأولى  ' }), 1000)
    sendLetter(draft({ text: 'الثانية' }), 1000 + RATE_LIMIT_MS)
    expect(listLetters(to).map((l) => l.text)).toEqual(['الثانية', 'الأولى'])
    expect(getSender()).toEqual({ id: 's202012345', name: 'سارة' })
    expect(listLetters(GRADUATES[1].graduate_id)).toEqual([])
  })

  it('rejects empty, oversized and incomplete letters', () => {
    const error = (patch: Partial<Draft>) => {
      const r = sendLetter(draft(patch))
      return r.ok ? null : r.error
    }
    expect(error({ text: '   \n ' })).toBe('empty')
    expect(error({ text: 'ا'.repeat(LETTER_MAX + 1) })).toBe('tooLong')
    expect(error({ senderName: ' ' })).toBe('noName')
    expect(error({ senderId: 'abc' })).toBe('noSender')
    expect(error({ graduateId: 'nobody' })).toBe('noRecipient')
    expect(listLetters(to)).toEqual([])
    expect(sendLetter(draft({ text: 'ا'.repeat(LETTER_MAX) })).ok).toBe(true)
  })

  it('allows one letter per sender per graduate per minute', () => {
    expect(sendLetter(draft(), 0).ok).toBe(true)
    expect(sendLetter(draft(), RATE_LIMIT_MS - 1)).toMatchObject({ ok: false, error: 'rateLimited', retryInMs: 1 })
    expect(sendLetter(draft({ senderId: 'S202012345' }), 5000).ok).toBe(false)
    expect(sendLetter(draft({ senderId: 's202099999' }), 5000).ok).toBe(true)
    expect(sendLetter(draft({ graduateId: GRADUATES[1].graduate_id }), 5000).ok).toBe(true)
    expect(sendLetter(draft(), RATE_LIMIT_MS).ok).toBe(true)
  })

  it('hides, restores and deletes a letter', () => {
    const r = sendLetter(draft(), 0)
    if (!r.ok) throw new Error(r.error)
    hideLetter(r.letter.id)
    expect(listLetters(to)).toEqual([])
    expect(listLetters(to, { hidden: true })).toHaveLength(1)
    hideLetter(r.letter.id, false)
    expect(listLetters(to)).toHaveLength(1)
    deleteLetter(r.letter.id)
    expect(listLetters(to)).toEqual([])
    // deleting does not reset the sender's rate limit
    expect(sendLetter(draft(), 1000).ok).toBe(false)
  })

  it('survives corrupted storage', () => {
    safeStorage.setItem(LETTERS_KEY, '{nope')
    expect(listLetters(to)).toEqual([])
    expect(sendLetter(draft()).ok).toBe(true)
  })
})
