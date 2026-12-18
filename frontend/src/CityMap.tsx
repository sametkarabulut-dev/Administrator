import { useBack } from './useBack'
import { useEffect, useRef, useState } from 'react'
import { forestPattern } from './forest'
import { Building2, ChevronDown, Route, Waypoints, Satellite, Crosshair, GraduationCap, Layers, MapPin, Minus, Plus, Snowflake, Trees, X } from 'lucide-react'
import { Map, type GeoJSONSource } from 'maplibre-gl'
import { cityLayer, DETAIL_ZOOM, type Building, type CityOptions } from './cityLayer'
import { cityStreets } from './cityStreets'
import { loadProvince, total, visibleBuildings } from './cityData'
import { style, terrain } from './cityStyle'
import { bounds, mapAsset, readFeatures, spatialIndex, type CityData, type Road, type XY } from './province'
import { roadUrl, showWinter, useRoadInspection, WinterKey } from './WinterLayer'
import { centers, HospitalInset, lakeCenter, siteByBuilding, SiteLabels, SitePicker, university, type Site } from './CityPlaces'
import { fitStreet, useStreetEffect } from './StreetEffect'
import { nearbyStreets } from './streetTrial'
import { useClosures, type Segment } from './CityClosures'
import { Snowfall } from './Snowfall'
import { SnowOperation } from './SnowOperation'
import './mapRuntime'
import './city.css'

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
const woods: Record<string, XY> = {
  'Bitlis Merkez': [42.09536, 38.413886], Tatvan: [42.3812343, 38.4767369],
  Ahlat: [42.2393363, 38.6454679], Adilcevaz: [42.7400941, 38.8031041],
  Güroymak: [41.97403, 38.5014528], Mutki: [41.7759875, 38.2976893], Hizan: [42.5220278, 38.237112],
}

export default function CityMap({agent, lake = false, storm = false}: {agent?:(map:Map)=>React.ReactNode, lake?:boolean, storm?:boolean} = {}) {
  const canvas = useRef<HTMLDivElement>(null)
  const options = useRef<CityOptions>({ buildings: true, trees: true, streets: true, winter: false, snow: 0.85, flat: false })
  const [map, setMap] = useState<Map>()
  const redraw = useRef<() => void>(() => {})
  const [trees, setTrees] = useState(true)
  const [district, setDistrict] = useState('Bitlis Merkez')
  const [overview, setOverview] = useState(lake)
  const [selected, setSelected] = useState<Building>()
  const [site, setSite] = useState<Site>()
  const [labels, setLabels] = useState(true)
  const [warning, setWarning] = useState('')
  const [flat, setFlat] = useState(false)
  const [show, setShow] = useState(true)
  const [streets, setStreets] = useState(true)
  const [winter, setWinter] = useState(false)
  const [snow, setSnow] = useState(85)
  const [falling, setFalling] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [closures, setClosures] = useState(false)
  const province = useRef<CityData | undefined>(undefined)
  const [trials,setTrials] = useState<Segment[]>([])
  const [trial,setTrial] = useState<Segment>()
  const [mission,setMission] = useState<Segment | 'tipi' | undefined>(storm ? 'tipi' : undefined)
  function watch(line?: Segment) {
    if (line) {
      setStreets(true)
      setWinter(false)
      window.scrollTo(0,0)
    } else if (storm) {
      if (history.state?.internal) history.back()
      else location.hash='sehir'
      return
    } else if (trial && map) fitStreet(map,trial)
    setMission(line)
  }
  const effect = useStreetEffect(map,trial,()=>setTrial(undefined))
  const {panel,overlay} = useClosures(map,closures,open => {
    if (!open) return visit('Bitlis merkez')
    if (flat) switchView(false)
    setTrial(undefined)
    setWinter(false)
    setClosures(true)
    setSelected(undefined)
    setSite(undefined)
  }, watch, Boolean(mission), !agent && !storm)

  const [woodsOpen, setWoodsOpen] = useState(false)
  useBack(!agent && !closures && !storm && (mission ? 'work' : trial ? 'trial' : selected ? 'building' : Boolean(site || overview || woodsOpen)), () => {
    if (mission) return watch()
    if (trial) return setTrial(undefined)
    if (selected) return setSelected(undefined)
    visit('Bitlis merkez')
  })

  function tryStreet(line?: Segment) {
    if (!map || !province.current) return
    if (!line) {
      const options = nearbyStreets(map,province.current)
      setTrials(options)
      line = options[0]
    }
    if (!line) {
      setWarning('Yakında uygun yol bulunamadı. Bir ilçe merkezine gidin.')
      return
    }
    setWarning('')
    if (flat) switchView(false)
    setTrial({...line})
    document.querySelector('.city aside')?.scrollTo(0,0)
    setStreets(true)
    setWinter(false)
    setSelected(undefined)
    setSite(undefined)
    fitStreet(map,line)
  }

  useEffect(() => {
    const request = new AbortController()
    let view: Map
    try {
      view = new Map({
        container: canvas.current!, style,
        ...(lake ? { center: lakeCenter, zoom: window.innerWidth > 1100 ? 9.35 : 8.8, ...aerial }
          : { center: places['Bitlis merkez'], zoom: agent ? 11 : 17.3, ...angle }),
        transformRequest: mapAsset, minZoom: 7.5, maxZoom: 20, attributionControl: { compact: true },
        maxBounds: [[40.4, 37.4], [43.95, 39.6]],
      })
      if (lake && view.getCanvas().clientWidth > 850) {
        view.easeTo({ center: lakeCenter, offset: [165, 0], duration: 0 })
      }
    } catch {
      setWarning('Şehir görünümü açılamadı. Tarayıcının WebGL desteğini kontrol edin.')
      return
    }
    view.on('error', event => {
      setWarning('sourceId' in event && event.sourceId === 'satellite' ? 'Uydu bağlantısı kesildi. Yerel katmanları kullanabilirsiniz.'
        : 'Bazı harita verileri yüklenemedi.')
    })
    view.once('style.load', async () => {
      view.addImage('pines', forestPattern(options.current.snow))
      view.setTerrain(terrain)
      try {
        const data = await loadProvince(view, request.signal)
        province.current = data
        view.addSource('buildings', {
          type: 'geojson', data: { type: 'FeatureCollection', features: [] },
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
        const model = cityLayer(view, data, options.current)
        view.addLayer(model.layer)
        const findBuilding = visibleBuildings(view, data, request.signal, model.refresh,
          () => setWarning('Bu bölgedeki bina izleri yüklenemedi.'))
        let loadingSignals = false
        redraw.current = () => {
          model.refresh()
          if (options.current.winter && !data.signals && !loadingSignals) {
            loadingSignals = true
            readFeatures<Road>(roadUrl, request.signal).then(items => {
              if (request.signal.aborted) return
              data.signals = spatialIndex(items)
              if (options.current.winter && options.current.streets) model.refresh()
            }).catch(() => { if (!request.signal.aborted) setWarning('Kar verisi yüklenemedi.') })
              .finally(() => { loadingSignals = false })
          }
        }
        view.on('click', event => {
          if (options.current.operation) return
          const [hit] = view.queryRenderedFeatures(event.point, { layers: ['footprint', 'blocks'] })
          const id = model.pick(event.point) ?? hit?.id
          setSelected(findBuilding(id))
          setSite(typeof id === 'number' ? siteByBuilding.get(id) : undefined)
        })
        view.on('mouseenter', 'footprint', () => { view.getCanvas().style.cursor = 'pointer' })
        view.on('mouseleave', 'footprint', () => { view.getCanvas().style.cursor = '' })
        setMap(view)
      } catch {
        if (!request.signal.aborted) setWarning('Şehir katmanı yüklenemedi.')
      }
    })
    return () => { request.abort(); view.remove() }
  }, [])

  useEffect(() => {
    if (!map) return
    Object.assign(options.current, { buildings: show, trees, streets, winter, flat })
    map.setLayoutProperty('forest', 'visibility', trees && !flat ? 'visible' : 'none')
    map.setLayoutProperty('satellite', 'visibility', flat ? 'visible' : 'none')
    map.setLayoutProperty('blocks', 'visibility', show && !flat ? 'visible' : 'none')
    map.setLayoutProperty('footprint', 'visibility', show ? 'visible' : 'none')
    map.setPaintProperty('footprint', 'fill-opacity', flat ? 0.32 : 0)
    for (const layer of cityStreets) map.setLayoutProperty(layer.id, 'visibility', streets ? 'visible' : 'none')
    showWinter(map, winter, streets)
    redraw.current()
  }, [map, flat, show, streets, trees, winter])

  useRoadInspection(map, winter && streets)

  useEffect(() => {
    if (!map) return
    options.current.selected = selected?.id
    const ids = selected ? [selected.id] : site?.buildings ?? []
    map.setFilter('outline', ['in', ['id'], ['literal', show ? ids : []]])
    const area = map.getSource<GeoJSONSource>('site')
    if (area?.type === 'geojson') area.setData({ type: 'FeatureCollection', features: site?.outline ? [
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [site.outline] } },
    ] : [] })
    map.triggerRepaint()
  }, [map, show, selected, site])

  useEffect(() => {
    const previous = options.current.snow
    options.current.snow = snow / 100
    map?.setPaintProperty('land', 'raster-brightness-min', snow / 180)
    map?.setPaintProperty('land', 'raster-saturation', -snow / 140)
    map?.triggerRepaint()
    if (!map || previous === options.current.snow) return
    // Kar sürgüsünü hareket ettirirken uzak orman dokusunu her karede üretme.
    const timer = setTimeout(() => map.updateImage('pines', forestPattern(snow / 100)), 120)
    return () => clearTimeout(timer)
  }, [map, snow])

  function revealMap() {
    setWoodsOpen(false)
    setClosures(false)
    setTrial(undefined)
    if (window.innerWidth <= 850) window.scrollTo(0, 0)
  }

  function switchView(next: boolean) {
    if (!map) return
    if (window.innerWidth <= 850) window.scrollTo(0,0)
    setFlat(next)
    map.setTerrain(next ? null : terrain)
    map.easeTo({ ...(next ? aerial : angle), duration: 500 })
  }

  function focusSite(next: Site) {
    if (!map) return
    revealMap()
    setOverview(false)
    const [lng, lat] = next.point
    setDistrict(next.district ?? 'Bitlis Merkez')
    setSite(next)
    setSelected(undefined)
    setLabels(true)
    const wide = map.getCanvas().clientWidth > 850
    const offset = wide && !canvas.current?.closest('.collapsed') ? 152 : 0
    const zoom = next === university ? 16.4 : next.group === 'İlçe merkezi' ? 16.75 : next.group === 'Köy' ? 16.9 : 17.35
    map.flyTo({ center: [lng, lat], zoom: wide ? zoom : Math.max(16.1, zoom - .65), offset: [offset, 0],
      ...(flat ? aerial : angle), duration: 1150 })
  }

  function visitWoods() {
    revealMap()
    setWoodsOpen(true)
    setSite(undefined)
    setSelected(undefined)
    setTrees(true)
    if (flat) switchView(false)
    // Mutki’de sırtın arkasındaki yolu görebilmek için karşı yamaçtan bak.
    const camera = district === 'Mutki' ? { pitch: 40, bearing: 148 } : { pitch: 48, bearing: -24 }
    map?.flyTo({ center: woods[district], zoom: 17.85, ...camera, duration: 1150 })
  }

  function visit(name?: string) {
    if (!map) return
    revealMap()
    setOverview(!name)
    if (name === 'Rahva kampüs') return focusSite(university)
    setSelected(undefined)
    setSite(undefined)
    if (name) setDistrict('Bitlis Merkez')
    if (name) map.flyTo({ center: places[name], zoom: 17.3, ...(flat ? aerial : angle), duration: 1050 })
    else {
      map.fitBounds(bounds, { padding: { left: map.getCanvas().clientWidth > 850 ? 405 : 28,
        top: 76, right: 68, bottom: 42 }, duration: 900, ...aerial })
    }
  }

  const info = selected?.properties
  const Container = agent ? 'div' : 'main'
  return <Container className="city">
    <section className="map" aria-label="Bitlis şehir modeli">
      <div className="canvas" ref={canvas} />
      {agent && map && agent(map)}
      {mission && map && province.current && <SnowOperation map={map} options={options.current}
        data={province.current} source={mission} close={()=>watch()}/>}
      {!mission && <>
      {!agent && map && falling && !flat && !closures && <Snowfall/>}
      {overlay}
      {effect.overlay}
      {!agent && map && labels && !closures && !trial && <SiteLabels map={map} active={site} onPick={focusSite}/>}
      {!agent && !closures && !trial && <HospitalInset onPick={focusSite}/>}
      {winter && <WinterKey roads={streets} city/>}
      </>}
      {warning && <p className="warning" role="alert">{warning}</p>}
      <div className="tools">
        {!agent && !mission && <>
        <button title="Bitlis Eren Üniversitesi" onClick={() => focusSite(university)}><GraduationCap size={18}/>BEÜ</button>
        <button title="Merkeze dön" onClick={() => visit('Bitlis merkez')}><Crosshair size={18}/></button>
        <button title="Görünümü değiştir" onClick={() => switchView(!flat)}>{flat ? '3D' : '2D'}</button>
        </>}
        <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
        <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
      </div>
    </section>
    {!agent && !mission && <aside>
      <h1>{trial ? 'Kapanışın etkisi' : closures ? 'Kapalı yollar' : 'Bitlis haritası'}</h1>
      {!closures && !trial && <div className="city-actions">
        <a href="#modul2"><Route/><span>Hastane rotası bul</span></a>
        <a href="#modul1/yollar"><Waypoints/><span>Yol durumlarını yönet</span></a>
        <a href="#uydu"><Satellite/><span>Kar örtüsünü incele</span></a>
      </div>}
      {!trial && !closures && <button className="start-work" onClick={()=>location.hash='sehir/tipi'}>
        <Snowflake size={18}/>Kar simülasyonunu başlat</button>}
      {trial && <button className="start-work" onClick={()=>watch(trial)}>Kar ve küremeyi canlandır</button>}
      {!trial && panel}
      {effect.panel}
      {!closures && <div className="street-trial">
        {!trial && <button disabled={!map} onClick={() => tryStreet()}>Bu bölgede sokak kapanışı dene</button>}
        {trial && <>
          <h2>Yakındaki diğer kesimleri dene</h2>
          {trials.map((line,i) => <button key={i} aria-pressed={trial.points === line.points} onClick={() => tryStreet(line)}>{line.id}</button>)}

        </>}
      </div>}
      {!closures && !trial && <>
      {!flat && <label className="snow-toggle"><Snowflake size={17}/>Kar yağışı · Simülasyon
        <input type="checkbox" checked={falling} onChange={e => setFalling(e.target.checked)}/>
      </label>}
      <div className="heading">
        <h2><MapPin size={17}/>Haritada yer bul</h2>
        {map ? <button onClick={() => visit()}>Tüm ili göster</button> : <small role="status">Yükleniyor…</small>}
      </div>
      <fieldset className="city-controls" disabled={!map}>
      <SitePicker onPick={focusSite}/>
      {(site || info) && <article className="site-info" aria-live="polite">
        <div className="heading">
          <h2><Building2 size={16}/>{site?.name || info?.name || 'Bina bilgisi'}</h2>
          <button title="Seçimi kaldır" onClick={() => { setSelected(undefined); setSite(undefined) }}><X size={16}/></button>
        </div>
        {site && <small>{site.group} · {site.district && site.district + ' · '} {site.point[1].toFixed(5)}° K, {site.point[0].toFixed(5)}° D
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
      <details>
        <summary>İlçeler ve orman yolları<ChevronDown size={16}/></summary>
        <div className="city-places districts">
          {centers.map(item => <button key={item.osm} aria-pressed={!overview && district === item.district}
            onClick={() => focusSite(item)}>{item.name === 'Bitlis' ? 'Merkez' : item.name}</button>)}
        </div>
        {!overview && <button className="woods" onClick={visitWoods}><Trees size={16}/>{district} orman yoluna git</button>}
        {overview && <p className="help">Orman yolunu görmek için bir ilçe seçin.</p>}
        <h3>Merkez ve Rahva</h3>
        <div className="city-places">
          {Object.keys(places).map(name => <button key={name} onClick={() => visit(name)}>{name}</button>)}
        </div>
      </details>
      <h2>Harita görünümü</h2>
      <div className="levels">
        <button aria-pressed={!flat} onClick={() => switchView(false)}>3D arazi</button>
        <button aria-pressed={flat} onClick={() => switchView(true)}>Uydu görüntüsü</button>
      </div>
      <details>
        <summary><Layers size={16}/>Katmanlar ve kar miktarı<ChevronDown size={16}/></summary>
        <label>Yer adları<input type="checkbox" checked={labels} onChange={() => setLabels(!labels)}/></label>
        <label>Binalar<input type="checkbox" checked={show} onChange={() => { setShow(!show); setSelected(undefined) }}/></label>
        <label>Yollar<input type="checkbox" checked={streets} onChange={() => setStreets(!streets)}/></label>
        {!flat && <label>Ağaçlar ve ormanlar<input type="checkbox" checked={trees} onChange={() => setTrees(!trees)}/></label>}
        <label>Kar örtüsü · Merkez ve Rahva<input type="checkbox" checked={winter} onChange={() => setWinter(!winter)}/></label>
        {winter && <p className="help">9 Kasım 2026 · Kar örtüsü yolun kapandığını kanıtlamaz. {!streets && 'Yol renklerini görmek için Yollar seçeneğini açın.'}</p>}
        {!flat && <>
          <label htmlFor="roof-snow"><Snowflake size={16}/>Zemin ve çatı karı<output>%{snow}</output></label>
          <input id="roof-snow" type="range" min="0" max="100" step="5" value={snow}
            onChange={e => setSnow(Number(e.target.value))} />
        </>}
      </details>
      </fieldset>
      <details>
        <summary>Harita verileri<ChevronDown size={16}/></summary>
        <p>7 ilçe · 356 köy · 6.449 yol kesimi · {total.toLocaleString('tr-TR')} bina izi.</p>
        <p>Kat bilgisi eksikse bina yüksekliği tahmin edilir. 267 ağacın konumu kayıtlıdır. Diğer ağaçlar ormanlık alanlarda temsili olarak gösterilir.</p>
      </details>
      </>}
    </aside>}
  </Container>
}
