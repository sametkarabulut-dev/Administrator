import {useEffect, useRef, useState} from 'react'
import {Crosshair, Pause, Play, RotateCcw, X} from 'lucide-react'
import {LngLatBounds, type Map} from 'maplibre-gl'
import {beginFlight, paths} from './closureCamera'
import {heading} from './vehiclePlacement'
import {streetWidth} from './surfaceRoads'
import {analyze} from './snow'
import {duration, newlyClosed, trafficAt, workSection, type Section} from './snowMotion'
import type {CityOptions} from './cityLayer'
import type {CityData, XY} from './province'
import type {Segment} from './CityClosures'
import {Snowfall} from './Snowfall'

type Site = {id: string, label: string, section?: Section}
type Props = {map: Map, data: CityData, options: CityOptions, source: Segment | 'tipi', close: ()=>void}

function site(data: CityData, {id,names,points}: Segment): Site {
  // Aynı yolun ardışık iki noktasını bul. Tünel veya eşleşmeyen çizgide araç gösterme.
  const section = workSection(points,(a,b)=>{
    const box = new LngLatBounds().extend(a).extend(b)
    const road = data.roads(box).find(r=>{
      const coords = r.geometry.coordinates
      return !r.properties.covered && coords.some(([x,y],i)=>x===a[0] && y===a[1] &&
        [coords[i-1],coords[i+1]].some(p=>p && p[0]===b[0] && p[1]===b[1]))
    })
    return road ? streetWidth(road.properties.highway) : 0
  })
  return {id, label: [id,...names].join(' · '), section}
}

function focus(map: Map, {points,length}: Section) {
  const {clientWidth:w,clientHeight:h} = map.getCanvas()
  const narrow = w<620
  const pixels = Math.min(w*(narrow ? 1.14 : .76),h*(narrow ? .72 : 1.36))
  const zoom = Math.min(20,19+Math.log2(pixels/(length*8.55)))
  const bearing = (narrow ? 55 : 21)-heading(points[0],points[length])*180/Math.PI
  beginFlight(map)
  map.flyTo({center:points[Math.round(length*.51)],zoom,pitch:48,bearing,
    offset:[0,narrow?-94:-50],duration:matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100})
}

function Playback({map,options,section}: Pick<Props,'map'|'options'> & {section:Section}) {
  const [playing,play] = useState(true)
  const [time,setTime] = useState(0)
  const job = useRef({section,time:0}).current
  useEffect(()=>{
    options.operation = job
    focus(map,section)
    return ()=>{ delete options.operation; map.triggerRepaint() }
  },[map,job,section,options])
  function seek(t:number) {
    job.time = t
    setTime(t)
    map.triggerRepaint()
  }
  useEffect(()=>{
    if (!playing) return
    let frame = 0, last = performance.now(), shown = job.time
    function tick(now:number) {
      if (now-last>=33) {
        // Kamera uçuşu veya arka planda kalan sekme sahneyi atlamasın.
        if (!document.hidden && !map.isMoving()) {
          job.time = Math.min(duration,job.time+Math.min(.15,(now-last)/1000))
          map.triggerRepaint()
          if (job.time-shown>=.1 || job.time===duration) setTime(shown=job.time)
        }
        last = now
      }
      if (job.time===duration) play(false)
      else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[map,job,playing])
  const {phase,waiting,cleared} = trafficAt(time,section.length)
  return <>
    {playing && time<9 && <Snowfall/>}
    <div className="work-state">
      <strong className={time>=22?'flow':time>=4?'blocked':''}>{phase}</strong>
      <span>{time>=22 ? 'Trafik serbest' : waiting ? waiting+' araç bekliyor' : 'Tipi'}</span>
      <button title="Yola odaklan" aria-label="Yola odaklan" onClick={()=>focus(map,section)}><Crosshair size={17}/></button>
    </div>
    <div className="work-progress">
      <button aria-label={playing?'Duraklat':'Oynat'} onClick={()=>{ if(time===duration) seek(0); play(!playing) }}>
        {playing?<Pause size={18}/>:<Play size={18}/>}
      </button>
      <input type="range" aria-label="Simülasyon zamanı" min="0" max={duration} step=".1" value={time}
        onChange={e=>{play(false);seek(+e.target.value)}}/>
      <output>{Math.floor(time)} / {duration} sn</output>
      <button aria-label="Baştan oynat" onClick={()=>{seek(0);play(true)}}><RotateCcw size={17}/></button>
    </div>
    <div className="work-steps">
      {['Kar yağışı','Kapanış','Küreme %'+Math.round(cleared*100),'Geçiş'].map((label,i)=>
        <button key={i} aria-pressed={i===(time<4?0:time<9?1:time<22?2:3)}
          onClick={()=>{play(false);seek([2,8,14,26][i])}}>{label}</button>)}
    </div>
  </>
}

export function SnowOperation({map,options,source,close,data}: Props) {
  const [sites,setSites] = useState<Site[]>()
  const [id,select] = useState('')
  const [error,setError] = useState(false)
  useEffect(()=>{
    if (source!=='tipi') { setSites([site(data,source)]); return }
    let active = true
    analyze(3).then(result=>{
      if (!active) return
      const names = Object.fromEntries(result.settlements.map(p=>[p.id,p.ad]))
      setSites(newlyClosed(result.roads).map(r=>site(data,{id:r.id,
        names:[names[r.baslangic],names[r.bitis]],points:paths[r.baslangic+'-'+r.bitis] ?? []})))
    }).catch(()=>{if(active) setError(true)})
    return ()=>{active=false}
  },[source,data])
  const current = sites?.find(s=>s.id===id) ?? sites?.find(s=>s.section)
  return <div className="snow-work"><div className="work-box">
    <div className="work-title">
      <small>{source==='tipi' ? 'Tipi · '+(sites?.length ?? '…')+' yeni kapanış' : 'Kar simülasyonu'}</small>
      <button onClick={close}><X size={15}/>Bitir</button>
    </div>
    {current?.section ? <>
      {source==='tipi' ? <select aria-label="Kapanan yol" value={current.id} onChange={e=>select(e.target.value)}>
        {sites?.map(s=><option key={s.id} value={s.id} disabled={!s.section}>
          {s.label}{!s.section && ' · 3D kesit yok'}
        </option>)}
      </select> : <b>{current.label}</b>}
      <Playback key={current.id} map={map} section={current.section} options={options}/>
    </> : <p>{error?'Kar verisi alınamadı.':!sites?'Yollar inceleniyor…':sites.length?
      'Bu yol için uygun 3D kesit yok.':'Tipide yeni kapanan yol yok.'}</p>}
  </div></div>
}
