import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { useStore } from '../state/store'
import { graduateOf } from '../logic/stations'
import { useReducedMotion } from '../logic/useMotionPref'
import { useStadiumView } from './state'
import { profileZone, zoneLabel, findSeat, eligibleZone, zoneColor, type Seat, type SeatingData } from './model'
import { StadiumScene } from './StadiumScene'
import { ShareSeatButton } from '../ui/ShareSeatButton'
import './stadium.css'

class PreviewBoundary extends Component<{children:ReactNode;message:string},{failed:boolean}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<div className="stadium-status" role="alert">{this.props.message}</div>:this.props.children}
}

export default function StadiumExplorer(){
  const open=useStadiumView(s=>s.open)
  return open?<Explorer/>:null
}

function Explorer(){
  const profile=useStore(s=>s.profile)!,ar=useStore(s=>s.settings.lang==='ar')
  const no3d=useStore(s=>s.webglFailed)
  const reduced=useReducedMotion()
  const dialog=useRef<HTMLDialogElement>(null),restore=useRef<HTMLElement|null>(null)
  const [data,setData]=useState<SeatingData|null>(null),[error,setError]=useState(false)
  const [zone,setZone]=useState(useStadiumView.getState().zone??profileZone(profile)),[selected,setSelected]=useState<Seat|null>(null)
  const [row,setRow]=useState(1),[mode,setMode]=useState<'overview'|'seat'>('overview')
  const graduate=graduateOf(profile)
  // ceremony day: "find my seat" — choose where to sit, then confirm
  const pick=useStadiumView(s=>s.pick)
  const text=(a:string,e:string)=>ar?a:e
  useEffect(()=>{
    restore.current=document.activeElement as HTMLElement
    dialog.current?.showModal()
    const onBack=()=>useStadiumView.getState().close()
    history.pushState({stadiumPreview:true},'')
    window.addEventListener('popstate',onBack)
    return ()=>{window.removeEventListener('popstate',onBack);restore.current?.focus()}
  },[])
  useEffect(()=>{
    const abort=new AbortController()
    fetch('/models/stadium-v04/seats.json',{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('seats');return r.json()}).then(setData).catch(e=>{if(e.name!=='AbortError')setError(true)})
    return ()=>abort.abort()
  },[])
  // in pick mode, start on the graduate's sample seat (or the first chair of their section)
  useEffect(()=>{
    if(!pick||!data)return
    const z=profileZone(profile)
    const seat=(graduate&&findSeat(data,z,graduate.seat_row,graduate.seat_number))||data.chairs.find(c=>c.zone===z)
    if(seat){setZone(seat.zone);setSelected(seat);setRow(seat.row!)}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[pick,data])
  const close=()=>{if(history.state?.stadiumPreview)history.back();else useStadiumView.getState().close()}
  const sitHere=()=>{if(!selected)return;useStadiumView.getState().confirm(selected);close()}
  const chooseZone=(id:string)=>{setZone(id);setSelected(null);setRow(1);setMode('overview')}
  const select=(seat:Seat)=>{if(!eligibleZone(profile,seat.zone))return;setZone(seat.zone);setSelected(seat);setRow(seat.row!);setMode('overview')}
  const allowed=eligibleZone(profile,zone)
  const seats=data?.chairs.filter(s=>s.zone===zone)??[]
  const rows=[...new Set(seats.map(s=>s.row!))].sort((a,b)=>a-b)
  return <dialog ref={dialog} className="stadium-explorer" dir={ar?'rtl':'ltr'} aria-labelledby="stadium-title" onCancel={e=>{e.preventDefault();close()}}>
    <header className="stadium-header">
      <div><span className="stadium-eyebrow">KFUPM · GRADMATE</span><h1 id="stadium-title">{pick?text('اختر مقعدك','Find my seat'):text('اكتشف مكان جلوسك','Explore your seating area')}</h1></div>
      <button onClick={close} aria-label={text('العودة إلى الخريطة','Return to map')}>← {text('الخريطة','Map')}</button>
    </header>
    <div className="stadium-layout">
      <div className="stadium-viewport">
        {data&&!no3d?<PreviewBoundary message={text('تعذر تحميل العرض ثلاثي الأبعاد. يمكنك استخدام قائمة المقاعد.','The 3D preview could not load. You can still use the seat list.')}>
          <Suspense fallback={<div className="stadium-status" role="status">{text('جارٍ تحميل الاستاد…','Loading stadium…')}</div>}>
            <Canvas dpr={[1,1.5]} camera={{position:[90,130,95],fov:50,near:.015,far:1000}} gl={{antialias:true}} aria-label={text('استاد الجامعة — عرض المقاعد','University stadium — seating preview')}>
              <StadiumScene data={data} selected={selected} zone={zone} mode={mode} onSelect={select} onZone={chooseZone} reduced={reduced} mine={profileZone(profile)} label={selected?text(`مقعدك · الصف ${selected.row} · المقعد ${selected.number}`,`Your seat · Row ${selected.row} · Seat ${selected.number}`):undefined}/>
            </Canvas>
          </Suspense>
        </PreviewBoundary>:<div className="stadium-status" role={error?'alert':'status'}>{error?text('تعذر تحميل المقاعد. أغلق العرض وحاول مرة أخرى.','Seats could not load. Close and retry.'):no3d?text('العرض ثلاثي الأبعاد غير متاح — استخدم قائمة المقاعد.','3D is unavailable — use the seat list.'):text('جارٍ تجهيز المقاعد…','Preparing seats…')}</div>}
        <div className="stadium-viewbar">
          <button className={mode==='overview'?'active':''} onClick={()=>setMode('overview')}>{text('المخطط ثلاثي الأبعاد','3D seating plan')}</button>
          <button className={mode==='seat'?'active':''} disabled={!selected||no3d} onClick={()=>setMode('seat')}>{text('المشهد من المقعد','View from seat')}</button>
        </div>
        <div className="stadium-legend" aria-hidden="true"><span><i className="is-section"/>{text('قسم كليتك','Your college')}</span>{selected&&<span><i className="is-row"/>{text('صفك','Your row')}</span>}</div>
        <p className="stadium-hint">{mode==='seat'?text('اسحب للنظر حولك · المنصة غرباً','Drag to look around · Stage to the west'):text('اسحب للدوران · قرّب بإصبعين · اضغط على كرسي','Drag to orbit · Pinch to zoom · Tap a chair')}</p>
      </div>
      <aside className="stadium-panel">
        <div className="stadium-panel-top"><h2>{text('منطقتك ومقعدك','Your section & seat')}</h2><button onClick={()=>chooseZone(profileZone(profile))}>{text('منطقتي','My section')}</button></div>
        <p className="stadium-record">{graduate?text(`بيانات تجريبية: ${graduate.seat_zone} · الصف ${graduate.seat_row} · المقعد ${graduate.seat_number}`,`Sample record: ${graduate.seat_zone} · Row ${graduate.seat_row} · Seat ${graduate.seat_number}`):text('اختر منطقة كليتك ثم مقعداً للمعاينة.','Choose your college section, then a seat to preview.')}</p>
        <div className={allowed?'stadium-eligibility allowed':'stadium-eligibility restricted'} role="status" style={{borderInlineStartColor:zoneColor(zone)}}>{allowed?text('هذه منطقة كليتك وفق المخطط — متاحة لمعاينة مقعدك','Your college section in the plan — eligible for seat preview'):text('هذه المنطقة مخصصة لفئة أخرى — يمكنك استعراض المنطقة فقط','This section is allocated to another group — section preview only')}</div>
        <details className="stadium-zones"><summary>{text('استعراض جميع المناطق وألوان الكليات','Browse all sections and college colors')}</summary><div className="stadium-zone-list" aria-label={text('مناطق الجلوس حسب الكلية','College seating sections')}>{data?.zones.map(z=><button key={z.id} aria-pressed={zone===z.id} onClick={()=>chooseZone(z.id)} style={{borderInlineStart:'6px solid '+zoneColor(z.id)}}><span>{zoneLabel(z.id,ar)}</span><small>{eligibleZone(profile,z.id)?text('منطقتك','Your section'):text('فئة أخرى','Other group')}</small></button>)}</div></details>
        <label htmlFor="stadium-zone">{text('المنطقة','Section')}</label>
        <select id="stadium-zone" value={zone} onChange={e=>chooseZone(e.target.value)}>{data?.zones.map(z=><option key={z.id} value={z.id}>{zoneLabel(z.id,ar)} ({z.count})</option>)}</select>
        <label htmlFor="stadium-row">{text('صف في النموذج','Model row')}</label>
        <select disabled={!allowed} id="stadium-row" value={row} onChange={e=>{setRow(Number(e.target.value));setSelected(null);setMode('overview')}}>{rows.map(r=><option key={r} value={r}>{text('صف','Row')} {r}</option>)}</select>
        <div className="stadium-seat-grid" aria-label={text('اختر مقعداً للمعاينة','Choose a seat to preview')}>{seats.filter(s=>s.row===row).map(s=><button disabled={!allowed} key={s.id} aria-pressed={selected?.id===s.id} aria-label={text(`معاينة المقعد ${s.number} في الصف ${s.row}`,`Preview seat ${s.number} in row ${s.row}`)} onClick={()=>select(s)}>{s.number}</button>)}</div>
        <p className="stadium-selection" aria-live="polite">{selected?text(`المعاينة: الصف ${selected.row} · المقعد ${selected.number}`,`Preview: row ${selected.row} · seat ${selected.number}`):text('حدد مقعداً لإظهار مكانه ومشاهدة المنصة منه.','Select a seat to highlight it and see the stage from it.')}</p>
        {pick&&<button className="stadium-primary stadium-sit" disabled={!selected||!allowed} onClick={sitHere}>{selected?text(`اجلس هنا · الصف ${selected.row} · المقعد ${selected.number}`,`Sit here · Row ${selected.row} · Seat ${selected.number}`):text('اختر مقعداً للجلوس','Choose a seat to sit in')}</button>}
        <button className={pick?'stadium-secondary':'stadium-primary'} disabled={!selected||no3d} onClick={()=>setMode('seat')}>{text('شاهد من هذا المقعد','See the view from this seat')} ↗</button>
        {selected&&allowed&&<ShareSeatButton className="stadium-secondary" seat={selected}/>}
        {graduate&&<button className="stadium-record-link" onClick={()=>{
          const result=data&&findSeat(data,profileZone(profile),graduate.seat_row,graduate.seat_number)
          if(result)select(result)
          else useStore.getState().toast(text('رقم المقعد التجريبي غير موجود في ترقيم هذا النموذج. اختر مقعداً للمعاينة.','The sample assignment does not match this model numbering. Select a preview seat.'))
        }}>{text('معاينة أرقام السجل التجريبي','Preview sample record numbers')}</button>}
        <p className="stadium-disclaimer">{text('التخصيص حسب الكلية والجنس والدرجة من مخطط الجلوس؛ لا تتوفر تقسيمات مستقلة حسب التخصص أو بيانات إشغال مباشرة. نموذج v04 من مخطط دفعة سابقة. ترقيم الصفوف والمقاعد هنا توضيحي، ولا يؤكد مقعدك الرسمي. اتبع التخصيص المعتمد من الجامعة.','Eligibility follows college, gender and degree in the plan, not individual-major subdivisions or live occupancy. v04 uses a previous cohort’s plan. Model row and seat numbers are illustrative and do not confirm an official assignment. Follow the university’s approved allocation.')}</p>
      </aside>
    </div>
  </dialog>
}
