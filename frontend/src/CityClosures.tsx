import { useBack } from './useBack'
import { useEffect, useState } from 'react'
import { LngLatBounds, type Map } from 'maplibre-gl'
import { Ban } from 'lucide-react'
import { loadRoute, type Dashboard } from './routing'
import type { XY } from './province'
import {beginFlight,focusClosure,paths} from './closureCamera'
import {Vehicle} from './Vehicle'
import {clearingSite} from './vehiclePlacement'

const hours = Array.from({length: 24}, (_, i) => String(i).padStart(2, '0') + ':00')
export type Segment = {id: string, points: XY[], names: string[]}

function segments(data: Dashboard) {
  return data.roads.filter(r => r.durum === 'kapali').map(road => {
    const pair = [road.baslangic, road.bitis].map(id => data.settlements.find(p => p.id === id)!)
    return {id: road.id, points: pair.map(p => [p.lon,p.lat] as XY), names: pair.map(p => p.ad), road}
  })
}

function fit(map: Map, lines: Segment[], selected=false) {
  if (!lines.length) return
  if (selected && lines[0].points.length>2) {
    focusClosure(map,lines[0].points)
    return
  }
  const box = new LngLatBounds()
  for (const line of lines) for (const point of line.points) box.extend(point)
  const wide = map.getCanvas().clientWidth > 850
  const panel = wide && !map.getContainer().closest('.collapsed')
  beginFlight(map)
  map.fitBounds(box, { padding: { left: panel ? 457 : 70, top: wide ? 130 : 65,
    bottom: wide ? 142 : 165, right: wide ? 130 : 85 }, pitch: 42, bearing: 0, duration: 1100, maxZoom: 15 })
  if (!wide) window.scrollTo(0, 0)
}

// Overlay above the 3D surface. All coordinates follow the map camera, including tilt.
export function ClosureLines({map, lines, selected, pick, route, hideLabels}: {
  route?: boolean, hideLabels?: boolean, map: Map, lines: Segment[], selected: string, pick?: (id: string) => void
}) {
  const [, update] = useState(0)
  useEffect(() => {
    const redraw = () => update(n => n+1)
    map.on('move',redraw)
    map.on('resize',redraw)
    map.on('idle',redraw)
    return () => {
      map.off('move',redraw)
      map.off('resize',redraw)
      map.off('idle',redraw)
    }
  }, [map])
  const labels: XY[] = []
  return <div className="closure-overlay">
    {lines.map(line => {
      const points = line.points.map(p => map.project(p))
      const a = points[0], b = points[points.length-1]
      const active = selected === line.id
      const x = (a.x+b.x)/2, y = (a.y+b.y)/2 - 24
      const label = !selected && Math.hypot(a.x-b.x,a.y-b.y) > 52 &&
        !labels.some(([lx,ly]) => Math.abs(x-lx)<54 && Math.abs(y-ly)<34)
      if (label) labels.push([x,y])
      const coords = points.map(p => p.x+','+p.y).join(' ')
      return <div key={line.id} className={active ? 'segment focused' : 'segment'}>
        <svg aria-hidden="true">
          <polyline points={coords} stroke="#fff" strokeWidth={active ? 18 : 10}/>
          <polyline points={coords} stroke={route ? "#073769" : "#801127"} strokeWidth={active ? 15 : 8}/>
          <polyline points={coords} stroke={route ? "#0788ef" : "#f62743"} strokeWidth={active ? 11 : 5}/>
          {active && !route && <polyline points={coords} stroke="white" strokeWidth="2" strokeDasharray="9 10"/>}
          {[a,b].map((p,i) => <circle key={i} cx={p.x} cy={p.y} r={active ? 8 : 4} fill={route ? "#0754a2" : "#96172d"} stroke="white" strokeWidth="2"/>)}
          {pick && <polyline points={coords} className="line-hit" stroke="transparent" strokeWidth="21"
            onClick={() => pick(line.id)}><title>{line.id} · {line.names.join(' – ')}</title></polyline>}
        </svg>
        {label && pick && <button className="closure-pin" style={{left:x, top:y}} onClick={() => pick(line.id)}>{line.id}</button>}
        {active && !hideLabels && [a,b].map((p,i) => <span className="end-label" key={i}
          style={{left:p.x, top:p.y + ((i ? b.y<a.y : a.y<=b.y) ? -30 : 30)}}>{line.names[i]}</span>)}
      </div>
    })}
  </div>
}

export function useClosures(map: Map | undefined, open: boolean, toggle: (open:boolean) => void,
  watch: (line?: Segment)=>void, watching: boolean, enabled = true) {
  const [hour, setHour] = useState('07:00')
  const [data, setData] = useState<Dashboard>()
  const [error, setError] = useState(false)
  const [selected, setSelected] = useState('')
  useEffect(() => {
    // Ajan görünümü kendi sorgusunu çalıştırıyor, bu panel orada gösterilmiyor.
    if (!enabled) return
    const request = new AbortController()
    setError(false)
    setData(undefined)
    const query = new URLSearchParams({kaynak:'K06', arac:'4x4', saat:hour, s1:'false'})
    loadRoute(query.toString(), request.signal).then(result => {
      if (!request.signal.aborted) setData(result)
    }).catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [hour, enabled])
  const closed = data ? segments(data) : []
  const active = closed.find(r => r.id === selected)
  const path = active && paths[active.road.baslangic+'-'+active.road.bitis]
  const focused = active && path?.length ? {...active,points:path} : active
  const loader = active && path && clearingSite(active.road,path)

  useEffect(() => {
    if (!open) setSelected('')
    if (!open || !map || !data || watching) return
    if (!active && selected) {setSelected('');return}
    fit(map,focused ? [focused] : closed,Boolean(focused))
  }, [map, open, data, selected, watching])

  useBack(open && (watching ? 'work' : selected || 'list'), () => watching ? watch() : selected ? pick('') : toggle(false))
  function pick(id:string) {
    if (id === selected && map) fit(map,focused ? [focused] : closed,Boolean(focused))
    setSelected(id)
  }

  const overlay = open && map && data && <>
    <ClosureLines map={map} lines={focused ? [focused] : closed} selected={selected} pick={pick}/>
    {loader && <Vehicle map={map} kind="loader" {...loader}/>}
    <div className="closure-key" aria-live="polite">
      <b>{active ? active.id+' · '+active.names.join(' – ') : closed.length+' kapalı yol'}</b>
      {loader && <small>Kar temizleme önerisi · Kar puanı +{active.road.puanlar.kar}</small>}
      {loader && focused && <button onClick={()=>watch(focused)}>Küremeyi izle</button>}
      <small>{hour} · {path?.length?'Temsili 3D güzergâh':'Şematik bağlantı'}{active && ' · '+active.road.uzunluk_km+' km'}</small>
      {focused && <button onClick={()=>fit(map,[focused])}>Yolun tamamı</button>}
      {active && <button onClick={() => pick('')}>Tümünü göster</button>}
    </div>
  </>
  const panel = <div className="closures">
    <button disabled={!map || (!data && !open)} aria-expanded={open} onClick={() => toggle(!open)}>
      <Ban size={17}/>{open ? 'Şehre dön' : error ? 'Yollar yüklenemedi' : data ?
        hour + ' · Kapalı yolları göster (' + closed.length + ')' : 'Yollar hesaplanıyor…'}
    </button>
    {open && <>
      <div className="heading"><small>15 Ocak 2027 · Şematik yollar</small>
        <select aria-label="Kapanış saati" value={hour} onChange={e => setHour(e.target.value)}>
          {hours.map(h => <option key={h}>{h}</option>)}
        </select>
      </div>
      <p>Yaklaşmak için haritada veya listede bir yol seçin.</p>
      <button className="reset-lines" disabled={!data} onClick={() => pick('')}>{error ? 'Yollar yüklenemedi' : data ? 'Tüm kapalı yollar (' + closed.length + ')' : 'Hesaplanıyor…'}</button>
      <div className="closed-list">{closed.map(({id,names,road}) =>
        <button key={id} aria-pressed={selected === id} onClick={() => pick(id)}>
          <b>{id}</b><span>{names.join(' – ')}
          <small>{road.uzunluk_km} km · {road.manuel === 'kapali' ? 'Elle kapatıldı' : 'Risk puanı ' + road.skor}</small></span>
        </button>)}</div>
    </>}
  </div>
  return {panel,overlay}
}
