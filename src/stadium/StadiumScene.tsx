import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import type { OrbitControls as Controls } from 'three-stdlib'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { zoneColor, eligibleZone, type Seat, type SeatingData } from './model'
import { useStore } from '../state/store'

const BASE='/models/stadium-v04/'
/** Level of detail on the campus map: full chairs only within `radius` metres of `at()`, simple blocks elsewhere. */
export type SeatLod = { at: () => { x: number; z: number }; radius: number }

export function SeatingInstances({seats,kind,select,lod}:{seats:Seat[];kind:'chair'|'terrace';select?:(s:Seat)=>void;lod?:SeatLod}){
  const {scene}=useGLTF(BASE+kind+'.glb')
  const ref=useRef<THREE.InstancedMesh>(null),farRef=useRef<THREE.InstancedMesh>(null)
  const prototype=useMemo(()=>{
    scene.updateMatrixWorld(true)
    const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[]
    scene.traverse(o=>{if(o instanceof THREE.Mesh){geometries.push(o.geometry.clone().applyMatrix4(o.matrixWorld));materials.push(Array.isArray(o.material)?o.material[0]:o.material)}})
    return {geometry:mergeGeometries(geometries,true)!,materials}
  },[scene])
  // the far stand-in: one box the size of the seat, in the seat's main colour (12 triangles instead of ~1,000–1,450)
  const proxy=useMemo(()=>{
    const g=prototype.geometry;g.computeBoundingBox()
    const size=g.boundingBox!.getSize(new THREE.Vector3()),c=g.boundingBox!.getCenter(new THREE.Vector3())
    const groups=g.groups.length?g.groups:[{start:0,count:1,materialIndex:0}]
    const main=groups.reduce((m,gr)=>gr.count>m.count?gr:m,groups[0])
    return {geometry:new THREE.BoxGeometry(size.x,size.y,size.z).translate(c.x,c.y,c.z),material:prototype.materials[main.materialIndex??0]}
  },[prototype])
  useEffect(()=>()=>{prototype.geometry.dispose();proxy.geometry.dispose()},[prototype,proxy])
  // every seat's matrix, computed once
  const matrices=useMemo(()=>{
    const out=new Float32Array(seats.length*16),dummy=new THREE.Object3D()
    seats.forEach((s,i)=>{dummy.position.set(s.x,s.y,s.z);dummy.rotation.set(0,s.rotation,0);dummy.updateMatrix();dummy.matrix.toArray(out,i*16)})
    return out
  },[seats])
  const nearIdx=useRef<number[]>([]),farIdx=useRef<number[]>([])
  const last=useRef<{x:number;z:number}|null>(null)
  const split=(p:{x:number;z:number}|null)=>{
    const near=ref.current,far=farRef.current;if(!near)return
    const r2=lod?lod.radius*lod.radius:Infinity
    const ni:number[]=[],fi:number[]=[]
    seats.forEach((s,i)=>{const d=p?(s.x-p.x)**2+(s.z-p.z)**2:0;(d<=r2?ni:fi).push(i)})
    ni.forEach((i,k)=>near.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),k*16))
    near.count=ni.length;near.instanceMatrix.needsUpdate=true
    if(far){fi.forEach((i,k)=>far.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),k*16));far.count=fi.length;far.instanceMatrix.needsUpdate=true}
    nearIdx.current=ni;farIdx.current=fi
  }
  useLayoutEffect(()=>{last.current=null;split(lod?{x:1e9,z:1e9}:null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[matrices])
  // re-split only when the graduate has moved a few metres
  useFrame(()=>{
    if(!lod)return
    const p=lod.at(),l=last.current
    if(l&&(p.x-l.x)**2+(p.z-l.z)**2<16)return
    last.current={x:p.x,z:p.z};split(p)
  })
  const pick=(list:React.RefObject<number[]>)=>select?(e:ThreeEvent<MouseEvent>)=>{if(e.delta>6||e.instanceId==null)return;e.stopPropagation();const seat=seats[list.current[e.instanceId]];if(seat?.row)select(seat)}:undefined
  return <>
    <instancedMesh ref={ref} args={[prototype.geometry,prototype.materials,seats.length]} frustumCulled={false} onClick={pick(nearIdx)}/>
    {lod&&<instancedMesh ref={farRef} args={[proxy.geometry,proxy.material,seats.length]} frustumCulled={false} onClick={pick(farIdx)}/>}
  </>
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
      const distance=seat?24:zone?55:130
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

export function StadiumGeometry({data,zone,onSelect,onZone,interactive=true,lod}:{data:SeatingData;zone:string;onSelect?:(seat:Seat)=>void;onZone:(zone:string)=>void;interactive?:boolean;lod?:SeatLod}) {
  const architecture=useGLTF(BASE+'architecture.glb')
  const scene=useMemo(()=>architecture.scene.clone(true),[architecture])
  const profile=useStore(s=>s.profile)
  const zones=useMemo(()=>data.zones.map(zone=>{
    const seats=data.chairs.filter(s=>s.zone===zone.id),xs=seats.map(s=>s.x),zs=seats.map(s=>s.z)
    return {...zone,x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs)+1.1,d:Math.max(...zs)-Math.min(...zs)+1.1}
  }),[data])
  return <>
    <primitive object={scene}/>
    <SeatingInstances seats={data.chairs} kind="chair" select={interactive?s=>{if(s.zone!==zone)onZone(s.zone);else if(eligibleZone(profile,s.zone)&&onSelect)onSelect(s);else onZone(s.zone)}:undefined} lod={lod}/>
    <SeatingInstances seats={data.terraces} kind="terrace" lod={lod}/>
    {zones.map(z=>{
      const active=zone===z.id,allowed=eligibleZone(profile,z.id)
      return <group key={z.id}>
        <mesh rotation-x={-Math.PI/2} position={[z.x,.105,z.z]} onClick={interactive?e=>{if(e.delta>6)return;e.stopPropagation();onZone(z.id)}:undefined}>
          <planeGeometry args={[z.w,z.d]}/><meshBasicMaterial color={active||allowed?zoneColor(z.id):'#8d9592'} transparent opacity={active?.85:allowed?.55:.17} depthWrite={false}/>
        </mesh>
        {(active||allowed)&&[[0,-z.d/2,z.w,.15],[0,z.d/2,z.w,.15],[-z.w/2,0,.15,z.d],[z.w/2,0,.15,z.d]].map(([x,zz,w,d],i)=><mesh key={i} position={[z.x+x,.15,z.z+zz]}><boxGeometry args={[w,.08,d]}/><meshBasicMaterial color={zoneColor(z.id)}/></mesh>)}
      </group>
    })}
  </>
}

export function StadiumScene({data,selected,zone,mode,onSelect,onZone,reduced}:{data:SeatingData;selected:Seat|null;zone:string;mode:'overview'|'seat';onSelect:(s:Seat)=>void;onZone:(z:string)=>void;reduced:boolean}){
  const zoneData=data.zones.find(z=>z.id===zone)
  return <>
    <color attach="background" args={['#dce9ee']}/>
    <hemisphereLight args={['#f0f7ff','#b9ab8c',2]}/>
    <directionalLight position={[20,70,30]} intensity={2.5}/>
    <StadiumGeometry data={data} zone={zone} onSelect={onSelect} onZone={onZone} interactive={mode==='overview'}/>
    {selected&&mode==='overview'&&<group position={[selected.x,selected.y+.05,selected.z]}>
      <mesh rotation-x={-Math.PI/2}><ringGeometry args={[.5,.72,32]}/><meshBasicMaterial color="#ffce48" side={THREE.DoubleSide} depthTest={false}/></mesh>
      <mesh position={[0,1.8,0]}><coneGeometry args={[.28,.6,12]}/><meshBasicMaterial color="#ffce48"/></mesh>
    </group>}
    <ViewCamera seat={selected} mode={mode} zone={zoneData} reduced={reduced}/>
  </>
}
