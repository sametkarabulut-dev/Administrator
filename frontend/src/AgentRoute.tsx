import { useBack } from './useBack'
import {useEffect, useMemo, useRef, useState} from 'react'
import {LngLatBounds, type Map} from 'maplibre-gl'
import {beginFlight,focusClosure,nodes,paths} from './closureCamera'
import type {Answer} from './decision'
import type {Dashboard} from './routing'
import type {XY} from './province'
import {Vehicle} from './Vehicle'
import {clearingSite,heading} from './vehiclePlacement'

function legs(data:Dashboard, result:Answer) {
  let current = result.kaynak
  return [...result.rota,...result.engeller].map(id=>{
    const road=data.roads.find(r=>r.id===id)!
    const from = road.bitis===current ? road.bitis : road.baslangic
    const to = from===road.baslangic ? road.bitis : road.baslangic
    if(result.rota.includes(id)) current=to
    const points=paths[from+'-'+to] ?? []
    const start=nodes[from], end=nodes[to]
    const links = points.length ? [[start,points[0]],[points.at(-1)!,end]] : [[start,end]]
    return {id,road,points,links,start,end}
  })
}

export function AgentRoute({map,data,result}: {map:Map,data:Dashboard,result:Answer}) {
  const lines=useMemo(()=>legs(data,result),[data,result])
  const [focus,setFocus]=useState('')
  const animation=useRef(0)
  const [position,setPosition]=useState<{center:XY,angle:number}>()
  const [,refresh]=useState(0)
  const source=nodes[result.kaynak]
  const target=result.hedef ? nodes[result.hedef] : null
  const inspectingBarrier=target && result.engeller.includes(focus)
  const visible=target ? lines.filter(l=>inspectingBarrier ? l.id===focus : result.rota.includes(l.id)) : lines
  const selectedRoad=visible.find(l=>l.id===focus)
  const loader=selectedRoad && clearingSite(selectedRoad.road,selectedRoad.points)
  const name=(id:string)=>data.settlements.find(p=>p.id===id)!.ad
  useBack(Boolean(focus), () => view(''))
  function stop() {
    cancelAnimationFrame(animation.current)
    setPosition(undefined)
  }
  function follow() {
    stop()
    map.stop()
    setFocus('travel')
    const path=lines.filter(l=>result.rota.includes(l.id)).flatMap(l=>[l.start,...l.points,l.end])
    const cumulative=[0]
    for (let i=1;i<path.length;i++) {
      const dx=(path[i][0]-path[i-1][0])*87000
      const dy=(path[i][1]-path[i-1][1])*111000
      cumulative.push(cumulative[i-1]+Math.hypot(dx,dy))
    }
    const total=cumulative.at(-1)!
    const duration=Math.max(10000,Math.min(45000,total*3))
    const wide=map.getCanvas().clientWidth>850
    const start=performance.now()
    let i=1, lastMove=-Infinity
    function frame(now:number) {
      const distance=total*Math.max(0,(now-start)/duration)
      while (i<path.length && cumulative[i]<=distance) i++
      if (i===path.length) { view('hospital'); return }
      const fraction=(distance-cumulative[i-1])/(cumulative[i]-cumulative[i-1])
      const a=path[i-1], b=path[i]
      const center:XY=[a[0]+fraction*(b[0]-a[0]),a[1]+fraction*(b[1]-a[1])]
      // Kamerayı her karede yenilemek yerine binaların yüklenmesine zaman tanı.
      if (now-lastMove>=650) {
        const zoom=total>15000 ? 15.5 : 16.25
        map.easeTo({center,offset:[wide?165:0,0],pitch:53,bearing:-18,zoom,duration:i===1?0:480})
        lastMove=now
      }
      setPosition({center,angle:heading(a,b)})
      animation.current=requestAnimationFrame(frame)
    }
    animation.current=requestAnimationFrame(frame)
  }
  function view(id:string,whole=false) {
    stop()
    setFocus(id)
    map.stop()
    const selected=lines.find(l=>l.id===id)
    if(!whole && selected?.road.durum==='kapali' && selected.points.length>1) {
      focusClosure(map,selected.points)
      return
    }
    const wide=map.getCanvas().clientWidth>850
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:850
    if ((id==='hospital' || !lines.length) && target) {
      map.easeTo({center:target,zoom:17.4,pitch:56,bearing:-24,offset:[wide?165:0,0],duration})
      return
    }
    const box=new LngLatBounds()
    for (const line of lines) {
      if(!id && target && !result.rota.includes(line.id)) continue
      if(id && line.id!==id) continue
      for (const p of [line.start,...line.points,line.end]) box.extend(p)
    }
    if (!id) box.extend(source)
    beginFlight(map)
    map.fitBounds(box,{padding:{left:wide?490:79,right:wide?152:80,top:wide?150:72,bottom:wide?176:142},
      pitch:40,bearing:0,duration,maxZoom:16.5})
  }
  useEffect(()=>{
    const draw=()=>refresh(n=>n+1)
    map.on('move',draw)
    map.on('resize',draw)
    map.on('idle',draw)
    view(!target ? lines.find(l=>l.road.durum==='kapali')?.id ?? '' : '')
    map.on('dragstart',stop)
    return ()=>{
      cancelAnimationFrame(animation.current)
      map.stop()
      map.off('dragstart',stop)
      map.off('move',draw);map.off('resize',draw);map.off('idle',draw)
    }
  },[map,lines])
  function project(point:XY) {
    const {x,y}=map.project(point)
    return {left:x,top:y}
  }
  const coords=(points:XY[])=>points.map(p=>{const {x,y}=map.project(p);return x+','+y}).join(' ')
  return <>
    <div className="closure-overlay agent-lines">
      <svg aria-hidden="true">
        {visible.map(({id,road,points,links})=>{
          const color=road.durum==='kapali'?'#ff394b':road.durum==='riskli'?'#ffae24':'#13baff'
          const line=coords(points)
          return <g key={id} opacity={focus.startsWith('Y') && focus!==id ? 0.35 : 1}>
            {links.map((pair,i)=><polyline key={i} points={coords(pair)} stroke={color} strokeWidth="5" strokeDasharray="2 9"/>)}
            {points.length>0 && <>
              <polyline points={line} stroke="#081f33" strokeWidth="13"/>
              <polyline points={line} stroke={color} strokeWidth="9"/>
              <polyline className={result.rota.includes(id)?'moving':''} points={line} stroke="white" strokeWidth="2" strokeDasharray="6 15"/>
            </>}
          </g>
        })}
      </svg>
      {visible.map(l=><button key={l.id} className={'route-tag '+l.road.durum}
        style={{...project(l.points[Math.floor(l.points.length/2)] ?? l.end),marginTop:loader && l.id===focus ? -64 : 0}}
        onClick={()=>view(l.id)}>{l.id}{l.road.durum==='kapali'?' · Kapalı':l.road.durum==='riskli'?' · Riskli':''}</button>)}
      {result.kaynak!==result.hedef && <strong className="route-origin" style={project(source)}>{name(result.kaynak)}</strong>}
      {target && result.hedef && <strong className="route-target" style={project(target)}>✚ {name(result.hedef)} Hastanesi</strong>}
      {loader && <Vehicle map={map} kind="loader" {...loader}/>}
      {position && (result.arac==='4x4' ? <Vehicle map={map} kind="ambulance" {...position}/> :
        <span className="route-car" style={project(position.center)}>●</span>)}
    </div>
    <div className="agent-key">
      {loader && <p>Kar temizleme önerisi · {focus}</p>}
      <b>{inspectingBarrier ? focus+' rotada kullanılmıyor' : target ? result.rota.length ? 'Seçilen rota · '+result.rota.join(' → ') : 'Hastanedesiniz' : 'Hastaneye geçiş yok'} · {result.saat}</b>
      <div>
        {result.rota.length>0 && <button className="follow" onClick={position?stop:follow}>{position?'Durdur':'Rotayı izle'}</button>}
        <button onClick={()=>view('')}>{inspectingBarrier?'Rotaya dön':'Tümünü gör'}</button>
        {lines.some(l=>l.id===focus && l.road.durum==='kapali') && <button onClick={()=>view(focus,true)}>Yolun tamamı</button>}
        {lines.map(l=><button key={l.id} aria-pressed={focus===l.id} onClick={()=>view(l.id)}>{l.id}
          {result.engeller.includes(l.id) && (l.road.durum==='kapali'?' · Kapalı':' · Araç geçemez')}</button>)}
        {target && <button onClick={()=>view('hospital')}>Hastaneye yaklaş</button>}
      </div>
    </div>
  </>
}
