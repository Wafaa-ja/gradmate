import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { FileLoader } from 'three'
import { useStore } from '../state/store'
import { StadiumGeometry } from './StadiumScene'
import { profileZone, type SeatingData } from './model'
import { useStadiumView } from './state'
import { walker } from '../nav/navigator'

/** Full-detail seats only around the graduate; simple blocks for the rest of the ~8,400 seats. */
const LOD = { at: () => walker.state, radius: 30 }

/** The exact same v04 assets render on the campus and in the seat explorer. */
export function CampusStadium(){
  const json=useLoader(FileLoader,'/models/stadium-v04/seats.json') as string
  const data=useMemo(()=>JSON.parse(json) as SeatingData,[json])
  const profile=useStore(s=>s.profile)
  const selected=useStadiumView(s=>s.zone)
  const mine=profile?profileZone(profile):''
  const highlight=useMemo(()=>mine?{zone:mine}:undefined,[mine])
  return <StadiumGeometry data={data} zone={selected??(profile?profileZone(profile):'')}
    onZone={zone=>{if(profile)useStadiumView.getState().show(zone)}} lod={LOD} highlight={highlight}/>
}
