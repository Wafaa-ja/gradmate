import { describe,it,expect } from 'vitest'
import seating from '../../public/models/stadium-v04/seats.json'
import { findSeat,profileZone,eligibleZone,zoneColor,type SeatingData } from './model'
const data:SeatingData=seating
describe('Blender v04 seating integration',()=>{
  it('allows only the allocated gender, college and degree section',()=>{
    const profile={name:'Test',graduateId:null,resident:false,college:'KBS',gender:'female',degree:'bachelor'} as const
    expect(eligibleZone(profile,'Female undergraduate | Business')).toBe(true)
    expect(eligibleZone(profile,'Female postgraduate | Business')).toBe(false)
    expect(eligibleZone(profile,'Male | Business')).toBe(false)
    expect(eligibleZone(profile,'Female undergraduate | Computing & Mathematics')).toBe(false)
    expect(eligibleZone(null,'Male | Business')).toBe(false)
    expect(zoneColor('Male | Business')).toBe('#2686cc')
    expect(zoneColor('Female undergraduate | Business')).toBe('#2686cc')
  })
  it('preserves all graduate seats and unique model addresses',()=>{
    const graduates=data.chairs.filter(s=>s.zone!=='Guests')
    expect(graduates).toHaveLength(2986)
    expect(new Set( graduates.map(s=>`${s.zone}/${s.row}/${s.number}`)).size).toBe(2986)
    expect(data.chairs).toHaveLength(3361)
    expect(data.zones).toHaveLength(18)
  })
  it('resolves all profile combinations to existing Blender zones',()=>{
    for(const college of ['CCM','CEP','CCH','KBS','CPG','CDB'] as const)
      for(const gender of ['male','female'] as const)
        for(const degree of ['bachelor','graduate'] as const)
          expect(data.zones.some(z=>z.id===profileZone({name:'Test',graduateId:null,resident:false,college,gender,degree}))).toBe(true)
  })
  it('does not silently substitute a missing assigned seat',()=>{
    expect(findSeat(data,'Male | Business',999,999)).toBeNull()
    const seat=findSeat(data,'Male | Business',1,1)
    expect(seat?.x).toBeTypeOf('number')
    expect(seat?.row).toBe(1)
  })
})
