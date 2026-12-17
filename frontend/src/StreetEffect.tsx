import { useEffect, useState } from 'react'
import { LngLatBounds, type Map } from 'maplibre-gl'
import { ClosureLines, type Segment } from './CityClosures'
import type { Access, StreetImpact } from './streetGraph'
import { beginFlight } from './closureCamera'

const fmt = (n:number) => Math.round(n).toLocaleString('tr-TR')
const length = (meters:number) => meters < 1000 ? fmt(meters)+' m' :
  (meters/1000).toLocaleString('tr-TR',{maximumFractionDigits:2})+' km'
const people = (n:number) => n > 0 && n < 1 ? '<1' : fmt(n)

type Mode = 'before'|'after'|'local'|'detour'

// Strip the shared approach and the identical final stretch to reveal the diversion.
function diversion(item:Access | undefined) {
  if (!item?.after) return []
  const a=item.before.points, b=item.after.points
  let left=0, right=0
  const limit=Math.min(a.length,b.length)
  while (left+1<limit && a[left+1]===b[left+1]) left++
  while (a.at(-1)===b.at(-1) && right+left+1<limit && a[a.length-2-right]===b[b.length-2-right]) right++
  return b.slice(left,b.length-right)
}

export function fitStreet(map:Map,trial:Segment,item?:Access,next:Mode='local') {
  const box = new LngLatBounds()
  for (const p of trial.points) box.extend(p)
  if (item && next==='detour') {
    for (const p of diversion(item)) box.extend(p)
  } else if (item && next!=='local') {
    for (const p of item.before.points) box.extend(p)
    for (const p of item.after?.points ?? []) box.extend(p)
  }
  const wide = map.getCanvas().clientWidth>850
  beginFlight(map)
  map.fitBounds(box,{padding:{left:wide?460:66,right:wide?150:82,top:wide?116:57,bottom:wide?215:248},
    pitch:next==='local'||next==='detour'?46:0,bearing:0,
    duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1350,maxZoom:18.5})
  if (!wide) window.scrollTo(0,0)
}

export function useStreetEffect(map:Map | undefined, trial:Segment | undefined, end:()=>void) {
  const [result,setResult] = useState<{line:Segment, impact:StreetImpact|null}>()
  const [index,setIndex] = useState(0)
  const [display,setMode] = useState<Mode>('local')
  const [worker,setWorker] = useState<Worker>()
  const running = Boolean(trial)
  useEffect(() => {
    if (!running) return
    const w = new Worker(new URL('./street.worker.ts',import.meta.url),{type:'module'})
    setWorker(w)
    return () => { w.terminate(); setWorker(undefined); setResult(undefined) }
  },[running])
  useEffect(() => {
    if (!trial || !worker || !map) return
    let active = true
    setMode('local')
    setIndex(0)
    setResult(undefined)
    worker.onmessage = ({data}) => {
      if (!active || data.id !== trial.id) return
      const impact:StreetImpact|null = data.impact
      const first = impact?.examples.findIndex(p => p.after && p.after.meters > p.before.meters+.01) ?? -1
      const lost = impact?.examples.findIndex(p => !p.after) ?? -1
      setIndex(first >= 0 ? first : Math.max(0,lost))
      setResult({line:trial,impact})
    }
    worker.onerror = () => { if (active) setResult({line:trial,impact:null}) }
    worker.postMessage({id:trial.id,points:trial.points})
    return () => {active=false}
  },[trial,worker,map])

  if (!trial || !map) return {}
  const impact = result?.line===trial ? result.impact : undefined
  const place = impact?.examples[index]
  const mode = place ? display : 'local'
  const route = mode==='local' ? undefined : place?.[mode==='detour'?'after':mode]
  const delta = place?.after ? place.after.meters - place.before.meters : 0
  const note = !place ? 'Başlangıç için bağlı yol bulunamadı' : !place.after ? 'Hastane bağlantısı kesildi' :
    delta <= .01 ? 'Mesafe değişmedi' : delta < 1 ? '1 metreden az uzadı' : length(delta)+' uzadı'
  function show(next:typeof mode, i=index) {
    if (!map || !trial) return
    setIndex(i)
    setMode(next)
    const item = impact?.examples[i]
    fitStreet(map,trial,item,next)
  }
  const overlay = <>
    {mode==='local' && delta>.01 && <ClosureLines map={map} lines={[{id:'route',points:diversion(place),names:[]}]} selected="route" route hideLabels/>}
    {mode!=='before' && <ClosureLines map={map} lines={[trial]} selected={trial.id} hideLabels={mode!=='local'}/>}
    {route && <ClosureLines map={map} lines={[{id:'route',points:mode==='detour'?diversion(place):route.points,names:mode==='detour'?['Ayrım','Bağlantı']:['Çıkış','Hastane']}]} selected="route" route/>}
    <div className="closure-key street-summary" role="status">
      <small>{trial.id} · Simülasyon</small>
      {!impact ? <b>{impact===null?'Analiz yüklenemedi':'Hastane yolları hesaplanıyor…'}</b> : <>
        <b>{place?.after ? 'Hastane yolu · '+note : note}</b>
        {place && <span>{place.name} · {length(place.before.meters)} → {place.after ? length(place.after.meters) : 'Ulaşılamaz'}</span>}
        <small>{people(impact.cutPopulation)} kişi erişimsiz · {people(impact.delayedPopulation)} kişinin yolu uzadı (2020 tahmini)</small>
        <div>
          {mode!=='before' && <span className="closed-dot">Kapalı kesim</span>}
          {(route || (mode==='local' && delta>.01)) && <span className="route-dot">{mode==='detour'||mode==='local'?'Alternatif yol':mode==='before'?'Önceki rota':'Yeni rota'}</span>}
        </div>
        <div>
          {place && <button onClick={()=>show(mode==='before'?'after':'before')}>{mode==='before'?'Sonraki rotayı gör':'Önceki rotayı gör'}</button>}
          {delta>.01 && <button onClick={()=>show(mode==='detour'?'local':'detour')}>{mode==='detour'?'Sokağa dön':'Alternatif yolu gör'}</button>}
          <button onClick={end}>Bitir</button>
        </div>
      </>}
    </div>
  </>
  const panel = <div className="street-result">
    <button className="back" onClick={end}>← Denemeyi bitir</button>
    <h2>{trial.id}</h2>
    {!impact ? <p role="status">{impact===null?'Analiz yüklenemedi. Denemeyi yeniden başlatın.':'Hastane yolları karşılaştırılıyor…'}</p> : <>
      <div className="metrics">
        <div>Erişimi kesilen<b>{people(impact.cutPopulation)} kişi</b></div>
        <div>Yolu uzayan<b>{people(impact.delayedPopulation)} kişi</b></div>
      </div>
      <small>2020 nüfus tahmini · Yalnızca simülasyon</small>
      <details><summary>Etkilenen yerler ({impact.lost.length+impact.delayed.length})</summary>
        <p>Yer adları tek bir başlangıç noktasını temsil eder. Nüfus, ayrı hücrelerden hesaplanır.</p>
        <p>Bağlantısı kesilen · {impact.lost.join(', ') || 'Yok'}</p>
        <p>Yolu uzayan · {impact.delayed.join(', ') || 'Yok'}</p>
      </details>
      {place ? <>
        <h2>En yakın hastaneye ulaşım</h2>
        <select aria-label="Rota başlangıcı" value={index} onChange={e=>show('after',+e.target.value)}>
          {impact.examples.map((p,i)=><option key={i} value={i}>{p.name}{!p.after?' · Rota yok':''}</option>)}
        </select>
        <div className="route-compare">
          <small>Önce · {length(place.before.meters)}</small>{place.before.hospital}
          <small>Sonra · {place.after ? length(place.after.meters) : 'Ulaşılamaz'}</small>{place.after?.hospital}
          <strong>{note}</strong>
        </div>
        <div className="levels">
          <button aria-pressed={mode==='local'} onClick={()=>show('local')}>Sokak</button>
          <button aria-pressed={mode==='before'} onClick={()=>show('before')}>Önce</button>
          <button aria-pressed={mode==='after'} onClick={()=>show('after')}>Sonra</button>
        </div>
        {delta>.01 && <button className="detour" aria-pressed={mode==='detour'} onClick={()=>show('detour')}>Alternatif yola yakınlaş</button>}
        <small>Mavi çizgi hastane rotası, kırmızı çizgi kapalı kesim. Canlı yol bilgisi içermez.</small>
      </> : <p>Bu kesimin uçları için kapanıştan önce de hastane rotası bulunamadı.</p>}
      <details><summary>Hesabın kapsamı</summary>
        <p>Meta HRSL 2020 nüfus hücreleri en fazla 250 m, yerleşim ve hastane konumları 500 m içindeki yol noktalarına bağlandı. Başlangıçta erişimi olan yaklaşık {fmt(impact.coverage)} kişi hesaba katıldı. Başlangıç rotası bulunamayan {impact.unknown} yer dışarıda kaldı.</p>
        <p>Kapanan kesimin içindeki yol noktaları da bağlantısız kalabilir. Yaya erişimi hesaba katılmaz. Tek yönler korunur, tarla yolları dışarıda kalır. Hastane girişleri ve yol açıklığı doğrulanmadı. Canlı navigasyon için kullanmayın.</p>
        <a href="https://data.humdata.org/dataset/turkey-high-resolution-population-density-maps-demographic-estimates" target="_blank" rel="noreferrer">Meta / Columbia · HDX · CC BY</a>
      </details>
    </>}
  </div>
  return {overlay,panel}
}
