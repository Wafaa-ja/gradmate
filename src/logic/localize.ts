import en from '../data/stations.en.json'
import type { GenderDetails, Gender, Lang, Station } from '../data/types'

type EnEntry = {
  title?: string
  question?: string
  summary?: string
  steps?: string[]
  location?: string
  bring?: string[]
  next_deadline?: string
  links?: string[]
  note?: string
  rules?: string[]
  male?: GenderDetails
  female?: GenderDetails
}

const EN = en as unknown as Record<string, EnEntry>

export interface StationView {
  id: string
  order: number
  title: string
  question: string
  summary: string
  steps: string[]
  location: string
  bring: string[]
  deadlineLabel: string | null
  deadlineAt: string | null
  links: { label: string; url: string }[]
  note: string | null
  rules: string[]
  details: GenderDetails | null
}

/** Station text in the chosen language, with only the graduate's own gender details. */
export function viewStation(s: Station, lang: Lang, gender: Gender | undefined): StationView {
  const e = lang === 'en' ? EN[s.id] ?? {} : {}
  const pick = <T,>(enVal: T | undefined, arVal: T): T => (lang === 'en' && enVal !== undefined ? enVal : arVal)
  const arDetails = gender ? s[gender] : null
  const enDetails = gender ? e[gender] : undefined
  return {
    id: s.id,
    order: s.order,
    title: pick(e.title, s.title),
    question: pick(e.question, s.question),
    summary: pick(e.summary, s.summary),
    steps: pick(e.steps, s.steps),
    location: pick(e.location, s.location),
    bring: pick(e.bring, s.bring),
    deadlineLabel: s.next_deadline ? pick(e.next_deadline, s.next_deadline.label) : null,
    deadlineAt: s.next_deadline?.at ?? null,
    // the supplied data holds example.com placeholders: hidden until the real addresses replace them
    links: s.links
      .map((l, i) => ({ url: l.url, label: lang === 'en' && e.links?.[i] ? e.links[i] : l.label }))
      .filter((l) => !l.url.startsWith('https://example.com/')),
    note: s.note ? pick(e.note, s.note) : null,
    rules: s.rules ? pick(e.rules, s.rules) : [],
    details: arDetails ? (lang === 'en' && enDetails ? { ...arDetails, ...enDetails } : arDetails) : null,
  }
}

export const DETAIL_LABELS: Record<string, { ar: string; en: string }> = {
  window: { ar: 'فترة الاستلام', en: 'Pickup window' },
  location: { ar: 'الموقع', en: 'Location' },
  dress_code: { ar: 'الزي المعتمد', en: 'Approved dress code' },
  not_allowed: { ar: 'غير مسموح', en: 'Not allowed' },
  parking: { ar: 'مواقفك', en: 'Your parking' },
  pickup: { ar: 'نقطة ركوب الحافلة', en: 'Bus pickup point' },
  stadium_gate: { ar: 'بوابة دخولك', en: 'Your entry gate' },
  exit: { ar: 'مخرجك', en: 'Your exit' },
}
