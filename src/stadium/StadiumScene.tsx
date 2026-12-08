import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Html, OrbitControls, useGLTF } from '@react-three/drei'
import type { OrbitControls as Controls } from 'three-stdlib'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { zoneColor, eligibleZone, type Seat, type SeatingData } from './model'
import { useStore } from '../state/store'

const BASE='/models/stadium-v04/'
/** Level of detail on the campus map: full chairs only within `radius` metres of `at()`, simple blocks elsewhere. */
export type SeatLod = { at: () => { x: number; z: number }; radius: number }

/** Chair tints: your college's section, and your row inside it. Multiplies the chair's own colours. */
const TINT_SECTION=new THREE.Color('#8ff2e6'),TINT_ROW=new THREE.Color('#ffc53d')
/** Which section and row to colour; `row` only when a seat is chosen. */
export type SeatHighlight={zone:string;row?:number}

export function SeatingInstances({seats,kind,select,lod,highlight}:{seats:Seat[];kind:'chair'|'terrace';select?:(s:Seat)=>void;lod?:SeatLod;highlight?:SeatHighlight}){
  const {scene}=useGLTF(BASE+kind+'.glb')
  const ref=useRef<THREE.InstancedMesh>(null),farRef=useRef<THREE.InstancedMesh>(null)
  const prototype=useMemo(()=>{
    scene.updateMatrixWorld(true)
    const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[]
    scene.traverse(o=>{if(o instanceof THREE.Mesh){geometries.push(o.geometry.clone().applyMatrix4(o.matrixWorld));materials.push(Array.isArray(o.material)?o.material[0]:o.material)}})
    return {geometry:mergeGeometries(geometries,true)!,materials}
  },[scene])
  // the far stand-in: a look-alike seat (seat, backrest and frame) built from the real model's shape and colours
  const proxy=useMemo(()=>lowPolySeat(prototype.geometry,prototype.materials),[prototype])
  useEffect(()=>()=>{prototype.geometry.dispose();proxy.geometry.dispose()},[prototype,proxy])
  // every seat's matrix, computed once
  const matrices=useMemo(()=>{
    const out=new Float32Array(seats.length*16),dummy=new THREE.Object3D()
    seats.forEach((s,i)=>{dummy.position.set(s.x,s.y,s.z);dummy.rotation.set(0,s.rotation,0);dummy.updateMatrix();dummy.matrix.toArray(out,i*16)})
    return out
  },[seats])
  // per-seat colour, or null when nothing is highlighted (the meshes then keep no colour buffer)
  const colors=useMemo(()=>{
    if(!highlight)return null
    const out=new Float32Array(seats.length*3).fill(1)
    seats.forEach((s,i)=>{if(s.zone!==highlight.zone)return;(s.row===highlight.row?TINT_ROW:TINT_SECTION).toArray(out,i*3)})
    return out
  },[seats,highlight?.zone,highlight?.row])
  const nearIdx=useRef<number[]>([]),farIdx=useRef<number[]>([])
  const last=useRef<{x:number;z:number}|null>(null)
  const split=(p:{x:number;z:number}|null)=>{
    const near=ref.current,far=farRef.current;if(!near)return
    const r2=lod?lod.radius*lod.radius:Infinity
    const ni:number[]=[],fi:number[]=[]
    seats.forEach((s,i)=>{const d=p?(s.x-p.x)**2+(s.z-p.z)**2:0;(d<=r2?ni:fi).push(i)})
    const fill=(mesh:THREE.InstancedMesh,idx:number[])=>{
      idx.forEach((i,k)=>mesh.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),k*16))
      mesh.count=idx.length;mesh.instanceMatrix.needsUpdate=true
      if(colors){
        mesh.instanceColor??=new THREE.InstancedBufferAttribute(new Float32Array(seats.length*3).fill(1),3)
        idx.forEach((i,k)=>mesh.instanceColor!.array.set(colors.subarray(i*3,i*3+3),k*3))
        mesh.instanceColor.needsUpdate=true
      }else if(mesh.instanceColor){mesh.instanceColor.array.fill(1);mesh.instanceColor.needsUpdate=true}
    }
    fill(near,ni);if(far)fill(far,fi)
    nearIdx.current=ni;farIdx.current=fi
  }
  useLayoutEffect(()=>{last.current=null;split(lod?{x:1e9,z:1e9}:null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[matrices])
  // new highlight: recolour in place, keeping the current near/far split
  useLayoutEffect(()=>{split(lod?last.current??{x:1e9,z:1e9}:null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[colors])
  // re-split when the graduate has moved 2 m (cheap: one pass over the seat list)
  useFrame(()=>{
    if(!lod)return
    const p=lod.at(),l=last.current
    if(l&&(p.x-l.x)**2+(p.z-l.z)**2<4)return
    last.current={x:p.x,z:p.z};split(p)
  })
  const pick=(list:React.RefObject<number[]>)=>select?(e:ThreeEvent<MouseEvent>)=>{if(e.delta>6||e.instanceId==null)return;e.stopPropagation();const seat=seats[list.current[e.instanceId]];if(seat?.row)select(seat)}:undefined
  return <>
    <instancedMesh ref={ref} args={[prototype.geometry,prototype.materials,seats.length]} frustumCulled={false} onClick={pick(nearIdx)}/>
    {lod&&<instancedMesh ref={farRef} args={[proxy.geometry,proxy.materials,seats.length]} frustumCulled={false} onClick={pick(farIdx)}/>}
  </>
}

/**
 * A 36-triangle stand-in for a seat model, for the far seats on the campus map. Built from the
 * model itself: material 0 is the shell (upholstery / terracotta polymer), material 1 the frame
 * (railing). The seat slab spans the shell's footprint, the backrest sits where the shell's top
 * part is, and a slim frame column carries it. Small parts (rubber feet) are left out.
 */
function lowPolySeat(geometry:THREE.BufferGeometry,materials:THREE.Material[]){
  const pos=geometry.getAttribute('position'),index=geometry.getIndex()
  const boxOf=(group:number,keep?:(y:number,lo:number,hi:number)=>boolean)=>{
    const g=geometry.groups.find(gr=>gr.materialIndex===group);if(!g)return null
    const all=new THREE.Box3(),v=new THREE.Vector3()
    for(let i=g.start;i<g.start+g.count;i++){v.fromBufferAttribute(pos,index?index.getX(i):i);all.expandByPoint(v)}
    if(!keep)return all
    const part=new THREE.Box3()
    for(let i=g.start;i<g.start+g.count;i++){v.fromBufferAttribute(pos,index?index.getX(i):i);if(keep(v.y,all.min.y,all.max.y))part.expandByPoint(v)}
    return part.isEmpty()?all:part
  }
  const shell=boxOf(0)!,back=boxOf(0,(y,lo,hi)=>y>lo+.6*(hi-lo))!,frame=boxOf(1)
  const box=(min:THREE.Vector3,max:THREE.Vector3)=>{const sz=max.clone().sub(min),c=max.clone().add(min).multiplyScalar(.5);return new THREE.BoxGeometry(Math.max(sz.x,.02),Math.max(sz.y,.02),Math.max(sz.z,.02)).translate(c.x,c.y,c.z)}
  const seatTop=shell.min.y+.07
  const parts=[
    box(shell.min,new THREE.Vector3(shell.max.x,seatTop,shell.max.z)),
    box(new THREE.Vector3(back.min.x,shell.min.y,back.min.z),back.max),
  ]
  const groups=[0,0]
  if(frame){
    const c=shell.getCenter(new THREE.Vector3()),w=(shell.max.x-shell.min.x)*.18,d=(shell.max.z-shell.min.z)*.18
    parts.push(box(new THREE.Vector3(c.x-w/2,Math.max(frame.min.y,0),c.z-d/2),new THREE.Vector3(c.x+w/2,shell.min.y,c.z+d/2)))
    groups.push(1)
  }
  // one material per part, in order: shell, shell, frame
  const merged=mergeGeometries(parts.map(p=>p.toNonIndexed()),true)!
  parts.forEach(p=>p.dispose())
  merged.groups.forEach((g,i)=>{g.materialIndex=groups[i]})
  return {geometry:merged,materials:[materials[0],materials[1]??materials[0]]}
}

function ViewCamera({seat,mode,zone,reduced}:{seat:Seat|null;mode:'overview'|'seat';zone:{x:number;z:number}|undefined;reduced:boolean}){
  const ref=useRef<Controls>(null)
  const {camera,size}=useThree()
  const desired=useRef<{position:THREE.Vector3;target:THREE.Vector3}|null>(null)
  useEffect(()=>{
    if(mode==='seat'&&seat){
      const eye=new THREE.Vector3(seat.x,seat.y+1.22,seat.z)
      desired.current={position:eye.clone().add(new THREE.Vector3(.06,0,0)),target:eye}
    }else{
      const center=seat?new THREE.Vector3(seat.x,0,seat.z):zone?new THREE.Vector3(zone.x,0,zone.z):new THREE.Vector3()
      const distance=seat?20:zone?55:130
      const mobile=size.width/size.height<.9?1.3:1
      desired.current={position:center.clone().add(new THREE.Vector3(distance*.75,distance*mobile,distance*.7)),target:center}
    }
  },[seat,mode,zone,reduced,size.width,size.height])
  useFrame((_,dt)=>{
    const target=desired.current,c=ref.current;if(!target||!c)return
    const alpha=reduced?1:1-Math.exp(-5*Math.min(dt,.1))
    camera.position.lerp(target.position,alpha);c.target.lerp(target.target,alpha);c.update()
    if(camera.position.distanceTo(target.position)<.002){camera.position.copy(target.position);c.target.copy(target.target);c.update();desired.current=null}
  })
  return <OrbitControls ref={ref} makeDefault enableDamping dampingFactor={.12} enablePan={mode!=='seat'} enableZoom={mode!=='seat'}
    minDistance={mode==='seat'?.05:5} maxDistance={mode==='seat'?.1:300} minPolarAngle={.1} maxPolarAngle={mode==='seat'?Math.PI-.1:1.4}
    rotateSpeed={mode==='seat'?-.4:.6} onStart={()=>{desired.current=null}}/>
}

export function StadiumGeometry({data,zone,onSelect,onZone,interactive=true,lod,highlight}:{data:SeatingData;zone:string;onSelect?:(seat:Seat)=>void;onZone:(zone:string)=>void;interactive?:boolean;lod?:SeatLod;highlight?:SeatHighlight}) {
  const architecture=useGLTF(BASE+'architecture.glb')
  const scene=useMemo(()=>{
    const copy=architecture.scene.clone(true)
    // on the campus map the campus has its own ground: the model's concourse slab would show through it as a grey band
    if(lod)copy.traverse(o=>{if(o instanceof THREE.Mesh&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>m.name.startsWith('Concourse')))o.visible=false})
    return copy
  },[architecture,lod])
  const profile=useStore(s=>s.profile)
  const zones=useMemo(()=>data.zones.map(zone=>{
    const seats=data.chairs.filter(s=>s.zone===zone.id),xs=seats.map(s=>s.x),zs=seats.map(s=>s.z)
    return {...zone,x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs)+1.1,d:Math.max(...zs)-Math.min(...zs)+1.1}
  }),[data])
  // a gold band on the floor under the highlighted row
  const band=useMemo(()=>{
    if(highlight?.row==null)return null
    const row=data.chairs.filter(s=>s.zone===highlight.zone&&s.row===highlight.row);if(!row.length)return null
    const xs=row.map(s=>s.x),zs=row.map(s=>s.z),pad=.45
    return {x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs)+2*pad,d:Math.max(...zs)-Math.min(...zs)+2*pad}
  },[data,highlight?.zone,highlight?.row])
  return <>
    <primitive object={scene}/>
    <SeatingInstances seats={data.chairs} kind="chair" select={interactive?s=>{if(s.zone!==zone)onZone(s.zone);else if(eligibleZone(profile,s.zone)&&onSelect)onSelect(s);else onZone(s.zone)}:undefined} lod={lod} highlight={highlight}/>
    {band&&<mesh rotation-x={-Math.PI/2} position={[band.x,.12,band.z]} renderOrder={1}><planeGeometry args={[band.w,band.d]}/><meshBasicMaterial color="#ffc53d" transparent opacity={.9} depthWrite={false}/></mesh>}
    <SeatingInstances seats={data.terraces} kind="terrace" lod={lod}/>
    {zones.map(z=>{
      const active=zone===z.id,allowed=eligibleZone(profile,z.id)||highlight?.zone===z.id
      return <group key={z.id}>
        <mesh rotation-x={-Math.PI/2} position={[z.x,.105,z.z]} onClick={interactive?e=>{if(e.delta>6)return;e.stopPropagation();onZone(z.id)}:undefined}>
          <planeGeometry args={[z.w,z.d]}/><meshBasicMaterial color={active||allowed?zoneColor(z.id):'#8d9592'} transparent opacity={active?.85:allowed?.55:.17} depthWrite={false}/>
        </mesh>
        {(active||allowed)&&[[0,-z.d/2,z.w,.15],[0,z.d/2,z.w,.15],[-z.w/2,0,.15,z.d],[z.w/2,0,.15,z.d]].map(([x,zz,w,d],i)=><mesh key={i} position={[z.x+x,.15,z.z+zz]}><boxGeometry args={[w,.08,d]}/><meshBasicMaterial color={zoneColor(z.id)}/></mesh>)}
      </group>
    })}
  </>
}

/** "You sit here": a light column, a floating pin, a pulsing ring and a label above the chosen chair. */
function SeatBeacon({seat,label,reduced}:{seat:Seat;label?:string;reduced:boolean}){
  const pin=useRef<THREE.Group>(null),ring=useRef<THREE.Mesh>(null)
  useFrame(({clock})=>{
    if(reduced)return
    const t=clock.elapsedTime
    if(pin.current)pin.current.position.y=4.2+Math.sin(t*2.4)*.35
    if(ring.current){const k=(t*.8)%1;ring.current.scale.setScalar(1+k*1.6);(ring.current.material as THREE.MeshBasicMaterial).opacity=.9*(1-k)}
  })
  return <group position={[seat.x,seat.y,seat.z]}>
    <mesh position={[0,2.2,0]} renderOrder={2}><cylinderGeometry args={[.22,.42,4.4,20,1,true]}/><meshBasicMaterial color="#ffd767" transparent opacity={.38} side={THREE.DoubleSide} depthWrite={false}/></mesh>
    <mesh rotation-x={-Math.PI/2} position={[0,.14,0]} renderOrder={2}><ringGeometry args={[.55,.75,40]}/><meshBasicMaterial color="#ffb703" side={THREE.DoubleSide} depthTest={false} transparent/></mesh>
    <mesh ref={ring} rotation-x={-Math.PI/2} position={[0,.14,0]} renderOrder={2}><ringGeometry args={[.6,.72,40]}/><meshBasicMaterial color="#ffb703" side={THREE.DoubleSide} depthTest={false} transparent/></mesh>
    <group ref={pin} position={[0,4.2,0]}>
      <mesh position={[0,.55,0]}><sphereGeometry args={[.62,24,16]}/><meshBasicMaterial color="#ffb703"/></mesh>
      <mesh position={[0,.55,0]}><sphereGeometry args={[.27,16,12]}/><meshBasicMaterial color="#ffffff"/></mesh>
      <mesh position={[0,-.25,0]} rotation-x={Math.PI}><coneGeometry args={[.5,1.1,24]}/><meshBasicMaterial color="#ffb703"/></mesh>
      {label&&<Html position={[0,1.6,0]} center zIndexRange={[20,0]} style={{pointerEvents:'none'}}><div className="seat-tag">{label}</div></Html>}
    </group>
  </group>
}

export function StadiumScene({data,selected,zone,mode,onSelect,onZone,reduced,mine,label}:{data:SeatingData;selected:Seat|null;zone:string;mode:'overview'|'seat';onSelect:(s:Seat)=>void;onZone:(z:string)=>void;reduced:boolean;mine?:string;label?:string}){
  const zoneData=data.zones.find(z=>z.id===zone)
  // colour the graduate's section; once a seat in it is chosen, its row too
  const row=selected&&selected.zone===mine?selected.row:undefined
  const highlight=useMemo(()=>mine?{zone:mine,row}:undefined,[mine,row])
  return <>
    <color attach="background" args={['#dce9ee']}/>
    <hemisphereLight args={['#f0f7ff','#b9ab8c',2]}/>
    <directionalLight position={[20,70,30]} intensity={2.5}/>
    <StadiumGeometry data={data} zone={zone} onSelect={onSelect} onZone={onZone} interactive={mode==='overview'} highlight={highlight}/>
    {selected&&mode==='overview'&&<SeatBeacon seat={selected} label={label} reduced={reduced}/>}
    <ViewCamera seat={selected} mode={mode} zone={zoneData} reduced={reduced}/>
  </>
}
