import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Crosshair, Eye, EyeOff, Minus, Plus, Satellite, X } from 'lucide-react'
import { LngLatBounds, Map as MapLibre, type FilterSpecification, type StyleSpecification } from 'maplibre-gl'
import meta from '../../shared/data/real/imagery/metadata.json'
import clear from '../../shared/data/real/imagery/clear.jpg'
import { addSignal, attribution, coordinates, roadName, roadUrl, useRoadInspection, WinterKey, winterScene, type Segment } from './WinterLayer'
import './satellite.css'

type Part = {
  type: 'Feature'
  properties: Segment
  geometry: { type: 'LineString', coordinates: [number, number][] }
}
type Road = {
  name: string, filter: FilterSpecification, bounds: LngLatBounds, covered: boolean
  snow: number, other: number, unknown: number
}
const style: StyleSpecification = {
  version: 8,
  sources: {
    clear: { type: 'image', url: clear, coordinates },
    snow: winterScene,
  },
  layers: [
    { id: 'base', type: 'background', paint: { 'background-color': '#23303b' } },
    { id: 'clear', type: 'raster', source: 'clear' },
    { id: 'snow', type: 'raster', source: 'snow', paint: { 'raster-opacity-transition': { duration: 200 } } },
  ],
}

const km = (meters: number) => (meters / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' km'
const total = (road: Road) => road.snow + road.other + road.unknown

// Aynı adlı parçaların uzunluklarını topla. Adsız yollar kendi sıra numarasını korur.
function summarize(parts: Part[]) {
  const grouped = new Map<string, Road>()
  for (const { properties: p, geometry } of parts) {
    const name = roadName(p)
    if (!grouped.has(name)) grouped.set(name, {
      name, bounds: new LngLatBounds(), covered: false, snow: 0, unknown: 0, other: 0,
      filter: p.name ? ['==', ['get', 'name'], name] : ['==', ['get', 'road'], p.road],
    })
    const road = grouped.get(name)!
    road[p.state] += p.meters
    if (p.covered) road.covered = true
    for (const xy of geometry.coordinates) road.bounds.extend(xy)
  }
  return grouped
}

function frame(map: MapLibre, road?: Road) {
  const wide = map.getContainer().clientWidth > 850
  const bounds = road?.bounds ?? new LngLatBounds(coordinates[3], coordinates[1])
  map.fitBounds(bounds, {
    padding: { left: wide ? 418 : 22, right: wide ? 80 : 38, top: wide ? 105 : 62, bottom: 90 },
    maxZoom: 15, duration: road ? 650 : 0,
  })
}

function setupRoads(view: MapLibre, features: Part[]) {
  view.addSource('roads', {
    type: 'geojson', data: { type: 'FeatureCollection', features },
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>',
  })
  view.addLayer({ id: 'selected', type: 'line', source: 'roads', filter: ['==', ['get', 'road'], -1],
    paint: { 'line-width': 10, 'line-color': '#fff181' } })
  addSignal(view)
}

export default function SatelliteRoads({ tabs }: { tabs: ReactNode }) {
  const canvas = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibre>()
  const [roads, setRoads] = useState<Road[]>([])
  const [selectedName, setSelectedName] = useState<string>()
  const selected = roads.find(road => road.name === selectedName)
  const [query, setQuery] = useState('')
  const [after, setAfter] = useState(true)
  const [lines, setLines] = useState(true)
  const [warning, setWarning] = useState('')
  const scene = after ? meta.snow : meta.clear

  useEffect(() => {
    const request = new AbortController()
    let view: MapLibre
    try {
      view = new MapLibre({
        container: canvas.current!, attributionControl: { compact: true, customAttribution: attribution }, style, maxZoom: 16,
        maxBounds: [coordinates[3], coordinates[1]], dragRotate: false, maxPitch: 0,
      })
    } catch {
      setWarning('Harita açılamadı. WebGL desteğini kontrol edin.')
      return
    }
    frame(view)
    view.on('error', () => setWarning('Uydu katmanı yüklenemedi.'))
    view.once('style.load', async () => {
      try {
        const response = await fetch(roadUrl, { signal: request.signal })
        if (!response.ok) throw new Error()
        const { features }: { features: Part[] } = await response.json()
        if (request.signal.aborted) return
        const groups = summarize(features)
        setupRoads(view, features)
        view.on('mouseenter', 'edge', () => { view.getCanvas().style.cursor = 'pointer' })
        view.on('mouseleave', 'edge', () => { view.getCanvas().style.cursor = '' })
        setRoads([...groups.values()].sort((a,b) => b.snow - a.snow))
        setMap(view)
      } catch {
        if (!request.signal.aborted) setWarning('Yol kesimleri okunamadı.')
      }
    })
    return () => { request.abort(); view.remove() }
  }, [])

  useEffect(() => {
    if (!map) return
    map.setPaintProperty('snow', 'raster-opacity', after ? 1 : 0)
    for (const layer of ['edge', 'signal', 'selected']) {
      map.setLayoutProperty(layer, 'visibility', after && lines ? 'visible' : 'none')
    }
    map.setFilter('selected', selected?.filter ?? ['==', ['get','road'], -1])
  }, [map, after, lines, selected])

  useRoadInspection(map, after && lines, setSelectedName)
  const filtered = roads.filter(road => query ? road.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'))
    : !road.name.startsWith('Kesim '))
  function focus(road?: Road) {
    setSelectedName(road?.name)
    if (map) frame(map, road)
    if (road) { setAfter(true); setLines(true) }
  }

  return <main className="satellite">
    <section className="map" aria-label="Sentinel-2 uydu görüntüleri">
      <div ref={canvas} className="canvas"/>
      {warning && <p role="alert" className="warning">{warning}</p>}
      <div className="tools">
        <button title="Çalışma alanına dön" onClick={() => focus()}><Crosshair size={18}/></button>
        <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
        <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
      </div>
      <WinterKey after={after} roads={lines}/>
      <div className="dates">
        <button aria-pressed={!after} onClick={() => setAfter(false)}>10 Eki 2026</button>
        <button aria-pressed={after} onClick={() => setAfter(true)}>9 Kas 2026</button>
        <button title={lines ? 'Yolları gizle' : 'Yolları göster'} disabled={!after} onClick={() => setLines(!lines)}>
          {after && lines ? <Eye size={17}/> : <EyeOff size={17}/>}Yollar
        </button>
      </div>
    </section>
    <aside>
      {tabs}
      <div className="heading"><h1><Satellite size={18}/> Bitlis merkez ve Rahva</h1><small>10 m</small></div>
      <p>Alt çubuktan çekim tarihini değiştir. Yol renkleri 9 Kasım’daki 20 metrelik pikselleri gösterir. Dar bir yolun açık veya kapalı olduğu buradan belirlenemez.</p>
      <div className="scene-result">
        <div className="heading"><b>{after ? '9 Kasım' : '10 Ekim'} 2026 · Kar ve buz</b><strong>%{scene.snowPct.toLocaleString('tr-TR',{maximumFractionDigits:1})}</strong></div>
        <small>Görüntü alanının oranı · <a href={scene.source} target="_blank" rel="noreferrer">Sahne kaydı ↗</a></small>
      </div>
      <div className="heading"><h2>9 Kasım · Yol çevresi</h2><small>{meta.roadCount} kesim</small></div>
      <div className="metrics">
        <div>Kar veya buz<b>{km(meta.snowKm * 1000)}</b></div>
        <div>Belirsiz<b>{km(meta.unknownKm * 1000)}</b></div>
      </div>
      <p className="help">Toplam {km(meta.totalKm * 1000)} yol çizgisi incelendi. {meta.snowRoadCount} kesimin en az bir bölümü kar veya buz görülen piksellerden geçiyor.</p>
      {selected && <article className="scene-result" aria-live="polite">
        <div className="heading"><b>{selected.name}</b><button title="Seçimi kaldır" onClick={() => setSelectedName(undefined)}><X size={16}/></button></div>
        <small>Kar veya buz · {km(selected.snow)} / {km(total(selected))}</small>
        <small>Diğer · {km(selected.other)} · Belirsiz · {km(selected.unknown)}</small>
        {selected.covered && <small>Tünel veya örtülü geçitler belirsiz sayıldı.</small>}
      </article>}
      <input type="search" placeholder="Yol adı veya kesim numarası" aria-label="Uydu görüntüsünde yol ara"
        value={query} onChange={e => setQuery(e.target.value)}/>
      <small>{query ? filtered.length + ' sonuç' : 'Adı bilinen yollar'} · Kar veya buz görülen uzunluk</small>
      {filtered.slice(0,40).map(road => <button className="road" key={road.name} aria-pressed={road === selected} onClick={() => focus(road)}>
        <span>{road.name}</span><b>{road.unknown === total(road) ? 'Belirsiz' : km(road.snow)}</b>
      </button>)}
      {filtered.length > 40 && <p>İlk 40 sonuç gösteriliyor. Kesim numarasıyla aramayı daraltabilirsin.</p>}
      <footer>Contains modified Copernicus Sentinel data [2026]. Yol çizgileri © OpenStreetMap katkıcıları.</footer>
    </aside>
  </main>
}
