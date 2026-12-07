import type { CollegeCode, DegreeLevel, Gender } from './types'

/**
 * College reference table.
 * - `glb` matches the college name used in the stadium GLB node extras
 *   (e.g. zone node `zone_male__business` has extras.college = "Business").
 * - `color` is the college colour from the official procession line-up sheets
 *   (the same colours the team's Blender v05 model uses for seat zones).
 * - `maleMarchOrder` is the order in the male procession group (largest to smallest).
 */
export interface College {
  code: CollegeCode
  ar: string
  en: string
  glb: string
  color: string
  maleMarchOrder: number
}

export const COLLEGES: Record<CollegeCode, College> = {
  CEP: { code: 'CEP', ar: 'كلية الهندسة والفيزياء', en: 'College of Engineering & Physics', glb: 'Engineering & Physics', color: '#E2703A', maleMarchOrder: 1 },
  CCM: { code: 'CCM', ar: 'كلية الحوسبة والرياضيات', en: 'College of Computing & Mathematics', glb: 'Computing & Mathematics', color: '#6B7380', maleMarchOrder: 2 },
  KBS: { code: 'KBS', ar: 'كلية إدارة الأعمال', en: 'KFUPM Business School', glb: 'Business', color: '#2F5FC4', maleMarchOrder: 3 },
  CDB: { code: 'CDB', ar: 'كلية التصميم والبيئة المبنية', en: 'College of Design & Built Environment', glb: 'Design & Built Environment', color: '#6B3E2E', maleMarchOrder: 4 },
  CCH: { code: 'CCH', ar: 'كلية الكيمياء والمواد', en: 'College of Chemicals & Materials', glb: 'Chemicals & Materials', color: '#E8A93A', maleMarchOrder: 5 },
  CPG: { code: 'CPG', ar: 'كلية البترول وعلوم الأرض', en: 'College of Petroleum Engineering & Geosciences', glb: 'Petroleum & Geosciences', color: '#B7322F', maleMarchOrder: 6 },
}

export const COLLEGE_LIST: College[] = Object.values(COLLEGES)

/**
 * Maps a graduate to the stadium GLB seat-zone node name.
 *
 * The data file's seat_zone codes (e.g. "KBS-MB", "CCM-FG") split male graduates into
 * bachelor (MB) and graduate (MG); the GLB has ONE male zone per college (bachelor + graduate),
 * and two female rows (undergraduate / postgraduate) split by college. This table is the bridge.
 */
export function glbZoneNode(code: CollegeCode, gender: Gender, degree: DegreeLevel): string {
  // GLB naming (Blender export): " & " → "__", other spaces → "_"
  // e.g. "Design & Built Environment" → zone_male__design__built_environment
  const words = COLLEGES[code].glb.toLowerCase().replace(/ & /g, '__').replace(/ /g, '_')
  if (gender === 'male') return `zone_male__${words}`
  return degree === 'bachelor' ? `zone_female_undergraduate__${words}` : `zone_female_postgraduate__${words}`
}

export function degreeLevel(degreeAr: string): DegreeLevel {
  return degreeAr === 'بكالوريوس' ? 'bachelor' : 'graduate'
}
