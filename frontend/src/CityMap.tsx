import { useEffect, useRef, useState } from 'react'
import { Building2, Crosshair, GraduationCap, Layers, MapPin, Minus, Plus, Snowflake, X } from 'lucide-react'
import { Map, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import { cityLayer, DETAIL_ZOOM, displayHeight, type Building, type CityOptions } from './cityLayer'
import { cityStreets } from './cityStreets'
import { showWinter, useRoadInspection, WinterKey } from './WinterLayer'
import { HospitalInset, siteByBuilding, SiteLabels, SitePicker, university, type Site } from './CityPlaces'
import './city.css'

const bounds: [number, number, number, number] = [42.01, 38.31, 42.23, 38.54]
const places: Record<string, [number, number]> = {
  'Bitlis merkez': [42.109, 38.402],
  'Beş Minare': [42.14183, 38.44516],
  'Hüsrev Paşa': [42.1323, 38.4307],
  'Hersan': [42.10695, 38.39508],
  'Rahva kampüs': [42.16293, 38.4795],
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
    ...cityStreets,
  ],
}

export default function CityMap() {
  const canvas = useRef<HTMLDivElement>(null)
  const options = useRef<CityOptions>({ buildings: true, snow: 0.25, flat: false })
  const [map, setMap] = useState<Map>()
  const [count, setCount] = useState(0)
  const [selected, setSelected] = useState<Building>()
  const [site, setSite] = useState<Site>()
  const [labels, setLabels] = useState(true)
  const [warning, setWarning] = useState('')
  const [flat, setFlat] = useState(false)
  const [show, setShow] = useState(true)
  const [streets, setStreets] = useState(true)
  const [winter, setWinter] = useState(false)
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
        for (const item of features) {
          item.properties.meters = displayHeight(item.properties)
          item.properties.group = siteByBuilding.get(item.id)?.group
        }
        view.addSource('buildings', {
          type: 'geojson', data: { type: 'FeatureCollection', features },
          attribution: '<a href="https://github.com/microsoft/GlobalMLBuildingFootprints">Microsoft Building Footprints</a>',
        })
        // Zemin izi, yakındaki Three.js binalarını tıklayarak seçmeyi sağlar.
        view.addLayer({ id: 'footprint', type: 'fill', source: 'buildings',
          paint: { 'fill-color': '#e1f0ff', 'fill-opacity': 0 } })
        view.addLayer({ id: 'blocks', type: 'fill-extrusion', source: 'buildings', maxzoom: DETAIL_ZOOM,
          paint: { 'fill-extrusion-height': ['get', 'meters'],
            'fill-extrusion-color': ['match', ['get','group'], ['Hastane', 'Diş sağlığı'], '#5fbade', '#e0d3c3'] } })
        view.addSource('site', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
        view.addLayer({ id: 'boundary', type: 'line', source: 'site',
          paint: { 'line-color': '#7fe3ff', 'line-width': 3, 'line-dasharray': [3, 2] } })
        view.addLayer({ id: 'outline', type: 'line', source: 'buildings', filter: ['==', ['id'], -1],
          paint: { 'line-color': '#68deff', 'line-width': 4 } })
        const model = cityLayer(view, features, options.current)
        view.addLayer(model.layer)
        view.on('click', event => {
          const [hit] = view.queryRenderedFeatures(event.point, { layers: ['footprint', 'blocks'] })
          const id = model.pick(event.point) ?? hit?.id
          setSelected(features.find(item => item.id === id))
          setSite(typeof id === 'number' ? siteByBuilding.get(id) : undefined)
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
    Object.assign(options.current, { buildings: show, flat, selected: selected?.id })
    map.setLayoutProperty('blocks', 'visibility', show && !flat ? 'visible' : 'none')
    map.setLayoutProperty('footprint', 'visibility', show ? 'visible' : 'none')
    map.setPaintProperty('footprint', 'fill-opacity', flat ? 0.32 : 0)
    for (const layer of cityStreets) map.setLayoutProperty(layer.id, 'visibility', streets ? 'visible' : 'none')
    showWinter(map, winter, streets)
  }, [map, flat, show, streets, selected, winter])

  useRoadInspection(map, winter && streets)

  useEffect(() => {
    if (!map) return
    const ids = selected ? [selected.id] : site?.buildings ?? []
    map.setFilter('outline', ['in', ['id'], ['literal', show ? ids : []]])
    const area = map.getSource<GeoJSONSource>('site')
    if (area?.type === 'geojson') area.setData({ type: 'FeatureCollection', features: site?.outline ? [
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [site.outline] } },
    ] : [] })
    map.triggerRepaint()
  }, [map, show, selected, site])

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

  function focusSite(next: Site) {
    if (!map) return
    const [lng, lat] = next.point
    setSite(next)
    setSelected(undefined)
    setLabels(true)
    const wide = map.getCanvas().clientWidth > 850
    const offset = wide && !canvas.current?.closest('.collapsed') ? 152 : 0
    const zoom = next === university ? 16.4 : next.group === 'Hastane' ? 17.35 : 17.8
    map.flyTo({ center: [lng, lat], zoom: wide ? zoom : zoom - .8, offset: [offset, 0],
      ...(flat ? aerial : angle), duration: 1150 })
  }

  function visit(name?: string) {
    if (!map) return
    if (name === 'Rahva kampüs') return focusSite(university)
    setSelected(undefined)
    setSite(undefined)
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
      {map && labels && <SiteLabels map={map} active={site} onPick={focusSite}/>}
      <HospitalInset onPick={focusSite}/>
      {winter && <WinterKey roads={streets} city/>}
      {warning && <p className="warning" role="alert">{warning}</p>}
      <div className="tools">
        <button title="Bitlis Eren Üniversitesi" onClick={() => focusSite(university)}><GraduationCap size={18}/>BEÜ</button>
        <button title="Merkeze dön" onClick={() => visit('Bitlis merkez')}><Crosshair size={18}/></button>
        <button title="Görünümü değiştir" onClick={() => switchView(!flat)}>{flat ? '3D' : '2D'}</button>
        <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
        <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
      </div>
    </section>
    <aside>
      <div className="heading"><h1>Şehir modeli</h1><small>{count ? count.toLocaleString('tr-TR') + ' bina izi' : 'Yükleniyor…'}</small></div>
      <p>Bitlis merkez ve Rahva · Gerçek bina izleri ve yol çizgileri. Yükseklik ve cepheler temsilidir.</p>
      <div className="levels">
        <button aria-pressed={flat} onClick={() => switchView(true)}>2D uydu</button>
        <button aria-pressed={!flat} onClick={() => switchView(false)}>3D arazi</button>
      </div>
      <SitePicker onPick={focusSite}/>
      {(site || info) && <article className="site-info" aria-live="polite">
        <div className="heading">
          <h2><Building2 size={16}/>{site?.name || info?.name || 'Bina bilgisi'}</h2>
          <button title="Seçimi kaldır" onClick={() => { setSelected(undefined); setSite(undefined) }}><X size={16}/></button>
        </div>
        {site && <small>{site.group} · {site.point[1].toFixed(5)}° K, {site.point[0].toFixed(5)}° D
          {site.outline && ' · Yerleşke sınırı'}</small>}
        {info && <>
          <div className="metrics">
            <div>Taban alanı<b>{info.area.toLocaleString('tr-TR')} m²</b></div>
            <div>Model yüksekliği<b>{info.meters} m</b></div>
          </div>
          <small>{info.source === 'OSM' ? 'OpenStreetMap' : 'Microsoft'} · {info.levels ? info.levels + ' kat kaydı' : 'Kat sayısı bilinmiyor'}</small>
        </>}
        {site && <div className="site-links">
          <a href={'https://www.openstreetmap.org/' + site.osm} target="_blank" rel="noreferrer">Harita kaydı ↗</a>
          {site.url && <a href={site.url} target="_blank" rel="noreferrer">Kurum sayfası ↗</a>}
        </div>}
      </article>}
      <div className="heading">
        <h2><MapPin size={16}/>Konumlar</h2>
        <button onClick={() => visit()}>Tüm alan</button>
      </div>
      <div className="city-places">
        {Object.keys(places).map(name => <button key={name} onClick={() => visit(name)}>{name}</button>)}
      </div>
      <h2><Layers size={16}/>Harita katmanları</h2>
      <label>Yer adları<input type="checkbox" checked={labels} onChange={() => setLabels(!labels)}/></label>
      <label>Bina izleri<input type="checkbox" checked={show} onChange={() => { setShow(!show); setSelected(undefined) }}/></label>
      <label>Yol ağı<input type="checkbox" checked={streets} onChange={() => setStreets(!streets)}/></label>
      <label>Uydu kar örtüsü · 9 Kas 2026<input type="checkbox" checked={winter} onChange={() => setWinter(!winter)}/></label>
      {winter && <p className="help">20 m piksellerdeki kar, yolun kapandığını göstermez. Binalar ve çatılar ayrı modeldir.</p>}
      <label htmlFor="roof-snow"><Snowflake size={16}/>Çatılarda kar <output>%{snow}</output></label>
      <input id="roof-snow" type="range" min="0" max="100" step="5" value={snow}
        disabled={flat || !show} onChange={e => setSnow(Number(e.target.value))} />
      <p className="help">Binaya tıklayarak kaynağı ve alanını gör. Çatı karı görsel bir ayardır. Uydu gözlemleri Kar arşivi ekranında.</p>
    </aside>
  </main>
}
