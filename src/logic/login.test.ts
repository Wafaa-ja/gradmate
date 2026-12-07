import { describe, expect, it } from 'vitest'
import { GRADUATES, findGraduateByStudentId, profileFromGraduate } from './stations'

describe('demo sign-in', () => {
  it('finds a graduate by student ID, ignoring case and spaces', () => {
    const g = GRADUATES[0]
    expect(findGraduateByStudentId(`  ${g.student_id.toUpperCase()} `)?.graduate_id).toBe(g.graduate_id)
  })

  it('returns nothing for an empty or unknown ID', () => {
    expect(findGraduateByStudentId('')).toBeUndefined()
    expect(findGraduateByStudentId('s000000000')).toBeUndefined()
  })

  it('builds the profile from the record', () => {
    for (const g of GRADUATES) {
      const p = profileFromGraduate(g)
      expect(p.graduateId).toBe(g.graduate_id)
      expect(p.college).toBe(g.college_code)
      expect(p.gender).toBe(g.gender === 'أنثى' ? 'female' : 'male')
      expect(p.degree).toBe(g.degree === 'بكالوريوس' ? 'bachelor' : 'graduate')
      expect(p.name).toBe(g.name)
    }
  })
})
