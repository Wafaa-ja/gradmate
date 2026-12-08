// Shapes of the hackathon data files (src/data/stations.json, src/data/graduates.json).
// The JSON files come from the technical-track attachment package. Team edits: the ceremony-day
// parking and bus text in stations.json, and `kfupm_resident` (KFUPM housing) in graduates.json.

export type Gender = 'male' | 'female'
export type Lang = 'ar' | 'en'

export interface Deadline {
  label: string
  at: string
}

export interface StationLink {
  label: string
  url: string
}

/** Gender-specific details. Keys vary per station (window, location, parking, pickup, exit…). */
export type GenderDetails = Record<string, string | string[]>

export interface Station {
  id: string
  order: number
  phase: string
  title: string
  question: string
  opens_at: string
  closes_at: string
  summary: string
  steps: string[]
  male: GenderDetails | null
  female: GenderDetails | null
  location: string
  bring: string[]
  next_deadline: Deadline | null
  links: StationLink[]
  source?: string
  note?: string
  rules?: string[]
  guests?: Record<string, unknown>
}

export interface StationsFile {
  meta: {
    batch: number
    note: string
    ceremony: { date: string; start: string; venue: string }
    rehearsal: { date: string; start: string; end: string }
    timezone: string
    stadium_gates: { id: number; name: string }[]
    stadium_exits: string[]
  }
  stations: Station[]
}

export interface Graduate {
  graduate_id: string
  student_id: string
  name: string
  gender: 'ذكر' | 'أنثى'
  college: string
  college_code: CollegeCode
  degree: 'بكالوريوس' | 'ماجستير' | 'دكتوراه'
  major: string
  march_group: string
  college_order_in_march: number
  seat_zone: string
  seat_row: number
  seat_number: number
  guest_tickets: number
  gown_pickup_date: string
  rehearsal_date: string
  ceremony_date: string
  stadium_gate: string
  stadium_exit: string
  gown_pickup_location: string
  /** lives in KFUPM housing (comes from the KFUPM portal with the rest of the record) */
  kfupm_resident: boolean
}

export type CollegeCode = 'CCM' | 'CEP' | 'CCH' | 'KBS' | 'CPG' | 'CDB'
export type DegreeLevel = 'bachelor' | 'graduate'
