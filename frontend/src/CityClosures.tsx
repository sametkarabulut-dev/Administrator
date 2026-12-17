import { useEffect, useState } from 'react'
import { Marker, LngLatBounds, type Map } from 'maplibre-gl'
import { Ban } from 'lucide-react'
import { loadRoute, type Dashboard } from './routing'
import type { Place } from './snow'

const hours = Array.from({length: 24}, (_, i) => String(i).padStart(2, '0') + ':00')

function fit(map: Map, points: Place[]) {
  const box = new LngLatBounds()
  for (const point of points) box.extend([point.lon, point.lat])
  map.fitBounds(box, { padding: { left: map.getCanvas().clientWidth > 850 ? 400 : 28,
    top: 90, bottom: 70, right: 76 }, pitch: 0, bearing: 0, duration: 650, maxZoom: 13 })
  if (window.innerWidth <= 850) window.scrollTo(0, 0)
}

export function CityClosures({map, open, toggle}: {
  map?: Map, open: boolean, toggle: (open: boolean) => void
}) {
  const [hour, setHour] = useState('07:00')
  const [data, setData] = useState<Dashboard>()
  const [error, setError] = useState(false)
  const [selected, setSelected] = useState('')
  useEffect(() => {
    const request = new AbortController()
    setError(false)
    setData(undefined)
    setSelected('')
    const query = new URLSearchParams({kaynak:'K06', arac:'4x4', saat:hour, s1:'false'})
    loadRoute(query.toString(), request.signal).then(result => {
      if (!request.signal.aborted) setData(result)
    }).catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [hour])

  useEffect(() => {
    if (open && map && data) fit(map, data.settlements)
  }, [open, map, data])

  useEffect(() => {
    if (!open || !map || !data) return
    const features = data.roads.filter(r => r.durum === 'kapali').map(r => ({
      type: 'Feature' as const, properties: { id: r.id },
      geometry: { type: 'LineString' as const, coordinates: ends(data,r).map(p => [p.lon,p.lat]) },
    }))
    map.addSource('closures', {type:'geojson', data:{type:'FeatureCollection',features}})
    map.addLayer({ id:'closure-edge', type:'line', source:'closures',
      paint:{'line-width':9, 'line-color':'#45141a'} })
    map.addLayer({ id:'closure-line', type:'line', source:'closures',
      paint:{'line-width':5, 'line-color':['case',['==',['get','id'],selected],'#ffdf78','#ff424e']} })
    const markers = features.map(feature => {
      const [a,b] = feature.geometry.coordinates
      const id = feature.properties.id
      const element = document.createElement('button')
      element.className = 'closure-pin'
      element.textContent = id
      const pair = ends(data, data.roads.find(r => r.id === id)!)
      element.title = pair.map(p => p.ad).join(' – ')
      element.onclick = event => {
        event.stopPropagation()
        setSelected(id)
        fit(map,pair)
      }
      return new Marker({element}).setLngLat([(a[0]+b[0])/2,(a[1]+b[1])/2]).addTo(map)
    })
    return () => {
      markers.forEach(marker => marker.remove())
      if (!map.getStyle()) return
      map.removeLayer('closure-line')
      map.removeLayer('closure-edge')
      map.removeSource('closures')
    }
  }, [map,open,data,selected])

  const closed = data?.roads.filter(r => r.durum === 'kapali') ?? []
  return <div className="closures">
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
      <p>Saati değiştirin veya yakınlaşmak için bir yol seçin.</p>
      <strong role="status">{error ? 'Yollar yüklenemedi' : data ? closed.length + ' kapalı yol' : 'Hesaplanıyor…'}</strong>
      <div className="closed-list">{data && closed.map(r => {
        const pair = ends(data,r)
        return <button key={r.id} aria-pressed={selected === r.id}
          onClick={() => {setSelected(r.id); fit(map!,pair)}}>
          <b>{r.id}</b><span>{pair.map(p => p.ad).join(' – ')}
          <small>{r.manuel === 'kapali' ? 'Elle kapatıldı' : 'Risk puanı ' + r.skor}</small></span>
        </button>
      })}</div>
    </>}
  </div>
}

function ends(data: Dashboard, road: Dashboard['roads'][number]) {
  return [road.baslangic, road.bitis].map(id => data.settlements.find(p => p.id === id)!)
}
