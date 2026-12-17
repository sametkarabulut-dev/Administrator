import { useEffect, useRef, useState } from 'react'
import { Building2, Crosshair, Layers, MapPin, Minus, Plus, Snowflake, X } from 'lucide-react'
import { Map, type StyleSpecification } from 'maplibre-gl'
import { cityLayer, DETAIL_ZOOM, displayHeight, type Building, type CityOptions } from './cityLayer'
import './city.css'

const bounds: [number, number, number, number] = [42.01, 38.31, 42.23, 38.54]
const places: Record<string, [number, number]> = {
  'Bitlis merkez': [42.109, 38.402],
  'Beş Minare': [42.14183, 38.44516],
  'Hüsrev Paşa': [42.1323, 38.4307],
  'Hersan': [42.10695, 38.39508],
  'Rahva kampüs': [42.1591572, 38.4814432],
  'Yükseliş': [42.0996, 38.4096],
}
const angle = { pitch: 56, bearing: -24 }
const aerial = { pitch: 0, bearing: 0 }
const terrain = { source: 'ground', exaggeration: 1 }
const style: StyleSpecification = {
  version: 8,
  sources: {
    ground: {
      type: 'raster-dem', encoding: 'terrarium', tileSize: 256, bounds, minzoom: 9, maxzoom: 13,
      tiles: [location.origin + '/city/terrain/{z}/{x}/{y}.png'], attribution: 'Mapzen Terrain Tiles',
    },
    satellite: {
      type: 'raster', tileSize: 256, maxzoom: 18,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      attribution: 'Esri, Vantor, Earthstar Geographics, GIS User Community',
    },
    streets: {
      type: 'geojson', data: '/city/streets.geojson',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>',
    },
  },
  layers: [
    { id: 'base', type: 'background', paint: { 'background-color': '#26343c' } },
    { id: 'satellite', type: 'raster', source: 'satellite',
      paint: { 'raster-brightness-max': 0.86, 'raster-saturation': -0.25 } },
    { id: 'streets', type: 'line', source: 'streets', paint: {
      'line-color': '#ffe6b7', 'line-opacity': 0.64,
      'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 17, 3.8, 19, 9],
    } },
  ],
}

export default function CityMap() {
  const canvas = useRef<HTMLDivElement>(null)
  const options = useRef<CityOptions>({ buildings: true, snow: 0.25, flat: false })
  const [map, setMap] = useState<Map>()
  const [count, setCount] = useState(0)
  const [selected, setSelected] = useState<Building>()
  const [warning, setWarning] = useState('')
  const [flat, setFlat] = useState(false)
  const [show, setShow] = useState(true)
  const [streets, setStreets] = useState(true)
  const [snow, setSnow] = useState(25)

  useEffect(() => {
    const request = new AbortController()
    let view: Map
    try {
      view = new Map({
        container: canvas.current!, style, center: places['Bitlis merkez'], zoom: 17.3, ...angle,
        minZoom: 9, maxZoom: 20, attributionControl: { compact: true },
        maxBounds: [[41.96, 38.28], [42.28, 38.57]],
      })
    } catch {
      setWarning('Şehir görünümü açılamadı. Tarayıcının WebGL desteğini kontrol edin.')
      return
    }
    view.on('error', event => {
      setWarning('sourceId' in event && event.sourceId === 'satellite' ? 'Uydu bağlantısı kesildi. Yerel katmanları kullanabilirsiniz.'
        : 'Bazı harita verileri yüklenemedi.')
    })
    view.once('style.load', async () => {
      view.setTerrain(terrain)
      try {
        const response = await fetch('/city/buildings.geojson', { signal: request.signal })
        if (!response.ok) throw new Error()
        const { features }: { features: Building[] } = await response.json()
        if (request.signal.aborted) return
        for (const item of features) item.properties.meters = displayHeight(item.properties)
        view.addSource('buildings', {
          type: 'geojson', data: { type: 'FeatureCollection', features },
          attribution: '<a href="https://github.com/microsoft/GlobalMLBuildingFootprints">Microsoft Building Footprints</a>',
        })
        // Zemin izi, yakındaki Three.js binalarını tıklayarak seçmeyi sağlar.
        view.addLayer({ id: 'footprint', type: 'fill', source: 'buildings',
          paint: { 'fill-color': '#e1f0ff', 'fill-opacity': 0 } })
        view.addLayer({ id: 'blocks', type: 'fill-extrusion', source: 'buildings', maxzoom: DETAIL_ZOOM,
          paint: { 'fill-extrusion-height': ['get', 'meters'], 'fill-extrusion-color': '#e0d3c3' } })
        view.addLayer({ id: 'outline', type: 'line', source: 'buildings', filter: ['==', ['id'], -1],
          paint: { 'line-color': '#68deff', 'line-width': 4 } })
        view.addLayer(cityLayer(view, features, options.current))
        view.on('click', event => {
          const [hit] = view.queryRenderedFeatures(event.point, { layers: ['footprint', 'blocks'] })
          setSelected(hit ? features.find(item => item.id === hit.id) : undefined)
        })
        view.on('mouseenter', 'footprint', () => { view.getCanvas().style.cursor = 'pointer' })
        view.on('mouseleave', 'footprint', () => { view.getCanvas().style.cursor = '' })
        setCount(features.length)
        setMap(view)
      } catch {
        if (!request.signal.aborted) setWarning('Bina katmanı yüklenemedi.')
      }
    })
    return () => { request.abort(); view.remove() }
  }, [])

  useEffect(() => {
    if (!map) return
    Object.assign(options.current, { buildings: show, flat })
    map.setLayoutProperty('blocks', 'visibility', show && !flat ? 'visible' : 'none')
    map.setLayoutProperty('footprint', 'visibility', show ? 'visible' : 'none')
    map.setPaintProperty('footprint', 'fill-opacity', flat ? 0.32 : 0)
    map.setLayoutProperty('streets', 'visibility', streets ? 'visible' : 'none')
    map.setFilter('outline', ['==', ['id'], selected?.id ?? -1])
  }, [map, flat, show, streets, selected])

  useEffect(() => {
    options.current.snow = snow / 100
    map?.triggerRepaint()
  }, [map, snow])

  function switchView(next: boolean) {
    if (!map) return
    setFlat(next)
    map.setTerrain(next ? null : terrain)
    map.easeTo({ ...(next ? aerial : angle), duration: 500 })
  }

  function visit(name?: string) {
    if (!map) return
    setSelected(undefined)
    if (name) map.flyTo({ center: places[name], zoom: 17.3, ...(flat ? aerial : angle), duration: 1050 })
    else {
      setFlat(true)
      map.setTerrain(null)
      map.fitBounds(bounds, { padding: { left: map.getCanvas().clientWidth > 850 ? 405 : 28,
        top: 76, right: 68, bottom: 42 }, duration: 900, ...aerial })
    }
  }

  const info = selected?.properties
  return <main className="city">
    <section className="map" aria-label="Bitlis şehir modeli">
      <div className="canvas" ref={canvas} />
      {warning && <p className="warning" role="alert">{warning}</p>}
      <div className="tools">
        <button title="Merkeze dön" onClick={() => visit('Bitlis merkez')}><Crosshair size={18}/></button>
        <button title="Görünümü değiştir" onClick={() => switchView(!flat)}>{flat ? '3D' : '2D'}</button>
        <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
        <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
      </div>
    </section>
    <aside>
      <div className="heading"><h1>Şehir modeli</h1><small>{count ? count.toLocaleString('tr-TR') + ' bina izi' : 'Yükleniyor…'}</small></div>
      <p>Bitlis merkez ve Rahva çevresi. Bina yükseklikleri, cepheler ve kar örtüsü temsilidir. Canlı yol durumu gösterilmez.</p>
      <div className="levels">
        <button aria-pressed={flat} onClick={() => switchView(true)}>2D uydu</button>
        <button aria-pressed={!flat} onClick={() => switchView(false)}>3D arazi</button>
      </div>
      <div className="heading">
        <h2><MapPin size={16}/>Konumlar</h2>
        <button onClick={() => visit()}>Tüm alan</button>
      </div>
      <div className="city-places">
        {Object.keys(places).map(name => <button key={name} onClick={() => visit(name)}>{name}</button>)}
      </div>
      <h2><Layers size={16}/>Harita katmanları</h2>
      <label>Bina izleri<input type="checkbox" checked={show} onChange={() => { setShow(!show); setSelected(undefined) }}/></label>
      <label>Yol ağı<input type="checkbox" checked={streets} onChange={() => setStreets(!streets)}/></label>
      <label htmlFor="roof-snow"><Snowflake size={16}/>Çatılarda kar <output>%{snow}</output></label>
      <input id="roof-snow" type="range" min="0" max="100" step="5" value={snow}
        disabled={flat || !show} onChange={e => setSnow(Number(e.target.value))} />
      <p className="help">Çatıları görmek için 3D görünümde bir konuma yaklaşın. Kar ayarı yarışma verilerini etkilemez.</p>
      <article aria-live="polite">
        <div className="heading">
          <h2><Building2 size={16}/>{info?.name || 'Bina bilgisi'}</h2>
          {selected && <button title="Seçimi kaldır" onClick={() => setSelected(undefined)}><X size={16}/></button>}
        </div>
        {info ? <>
          <div className="metrics">
            <div>Taban alanı<b>{info.area.toLocaleString('tr-TR')} m²</b></div>
            <div>Model yüksekliği<b>{info.meters} m</b></div>
          </div>
          <small>{info.source === 'OSM' ? 'OpenStreetMap' : 'Microsoft'} · {info.levels ? info.levels + ' kat kaydı' : 'Kat sayısı bilinmiyor'}</small>
        </> : <p>Kaynağı ve taban alanını görmek için haritada bir bina izine tıklayın.</p>}
      </article>
    </aside>
  </main>
}
