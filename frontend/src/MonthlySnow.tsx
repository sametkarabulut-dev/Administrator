import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Crosshair, Minus, Plus, Snowflake } from 'lucide-react'
import { Map, Marker } from 'maplibre-gl'
import snow from '../../shared/data/real/snow-monthly.json'
import snowfall from '../../shared/data/real/snowfall-days.json'
import network from '../../shared/data/real/bitlis.json'
import { FieldRecords } from './FieldRecords'
import './monthly.css'
import './mapRuntime'

const { north, west, step, rows, cols, months } = snow
const names = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const percent = (v: number | null) => v == null ? 'Veri yok' : '%' + v.toLocaleString('tr-TR')
const dayScale = Math.max(1, ...snowfall.districts.flatMap(d => d.means.map(v => v ?? 0)))
const districts = Object.entries(network.points).map(([name, [lon, lat]]) => ({
  name, lon, lat,
  id: Math.floor((north - lat) / step) * cols + Math.floor((lon - west) / step),
}))

// Hücreler kuzeybatı köşesinden itibaren satır sırasıyla gelir.
const cells = Array.from({ length: rows * cols }, (_, id) => {
  const x = west + (id % cols) * step
  const y = north - Math.floor(id / cols) * step
  return {
    type: 'Feature' as const, id,
    properties: Object.fromEntries(months.map(m => ['m' + m.month, m.values[id]])),
    geometry: { type: 'Polygon' as const, coordinates: [[
      [x, y], [x, y - step], [x + step, y - step], [x + step, y], [x, y],
    ]] },
  }
})

function overview(map: Map) {
  const desktop = map.getContainer().clientWidth > 850
  map.fitBounds([west, north - rows * step, west + cols * step, north], {
    padding: { left: desktop ? 397 : 8, right: desktop ? 60 : 8, top: desktop ? 76 : 54, bottom: 70 },
    duration: 0,
  })
}

function SnowfallDays({ name, month, onMonth }: { name: string, month: number, onMonth: (month: number) => void }) {
  const district = snowfall.districts.find(d => d.name === name)
  if (!district) return null
  const index = month - 1
  const days = district.means[index]
  const years = district.yearly.filter(row => row[index] != null).length
  const max = Math.max(...snowfall.districts.map(d => d.means[index] ?? -1))
  const leaders = snowfall.districts.filter(d => d.means[index] === max).map(d => d.name)
  const format = (value: number | null) => value == null ? '—' : value.toLocaleString('tr-TR')
  return <details className="snowfall-days">
    <summary>Kar yağışlı günler <b>{days == null ? 'Veri yok' : format(days) + ' gün'}</b></summary>
    <p className="help">{name} · {names[index]} ortalaması · {years}/3 yıl. Günlük en az {format(snowfall.thresholdCm)} cm yeni kar.</p>
    <div className="day-strip">
      {district.means.map((value, i) => <button key={i} aria-pressed={index === i}
        aria-label={names[i] + ' ' + (value == null ? 'veri yok' : format(value) + ' gün')}
        onClick={() => onMonth(i + 1)}>
        <span>{format(value)}</span>
        <span className="day-bar"><i style={{ height: ((value ?? 0) / dayScale * 100) + '%' }}/></span>
        {names[i].slice(0, 3)}
      </button>)}
    </div>
    <p className="help" aria-live="polite">{max > 0
      ? names[index] + ' ayında en yüksek ortalama · ' + leaders.join(', ') + ' (' + format(max) + ' gün)'
      : max === 0 ? 'Bu ay hiçbir merkezde eşiğe ulaşılmadı.' : 'Bu ay için veri yok.'}</p>
    <p className="help"><a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo · ERA5</a> model
      tahmini (yaklaşık 25 km). Merkezler aynı model hücresini paylaşabilir. Bu değerler uydu katmanından bağımsızdır.</p>
  </details>
}

export default function MonthlySnow({ tabs }: { tabs: ReactNode }) {
  const canvas = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map>()
  const [warning, setWarning] = useState('')
  const [month, setMonth] = useState(2)
  const [selected, setSelected] = useState(districts[0].id)
  const current = months[month - 1]
  const district = districts.find(d => d.id === selected)
  const center = cells[selected].geometry.coordinates[0][0]
  const location = district?.name ?? (center[1] - step / 2).toFixed(3) + '° K · ' + (center[0] + step / 2).toFixed(3) + '° D'

  function focus(view: Map | undefined, place: typeof districts[number]) {
    setSelected(place.id)
    if (!view) return
    const desktop = view.getContainer().clientWidth > 850
    if (!desktop) view.getContainer().scrollIntoView({ block: 'center' })
    view.easeTo({
      center: [place.lon, place.lat], zoom: 10.5, duration: 500,
      offset: [desktop ? 184 : 0, 0],
    })
  }

  useEffect(() => {
    let view: Map
    try {
      view = new Map({
        container: canvas.current!, attributionControl: { compact: true },
        style: {
          version: 8,
          sources: {
            satellite: {
              type: 'raster', tileSize: 256, maxzoom: 18,
              tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
              attribution: 'Esri, Vantor, Earthstar Geographics, GIS User Community',
            },
            coverage: {
              type: 'geojson', data: { type: 'FeatureCollection', features: cells },
              attribution: 'NASA GIBS · MODIS Terra',
            },
            routes: {
              type: 'geojson', attribution: '© OpenStreetMap contributors · OSRM',
              data: { type: 'FeatureCollection', features: network.roads.map(r => ({
                type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: r.geometry.coordinates },
              })) },
            },
          },
          layers: [
            { id: 'base', type: 'background', paint: { 'background-color': '#26343c' } },
            { id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-brightness-max': 0.8 } },
            { id: 'coverage', type: 'fill', source: 'coverage', paint: {
              'fill-opacity': 0.75, 'fill-outline-color': '#ffffff38', 'fill-color': 'transparent',
            } },
            { id: 'road-edge', type: 'line', source: 'routes', paint: { 'line-color': '#152538', 'line-width': 4 } },
            { id: 'roads', type: 'line', source: 'routes', paint: { 'line-color': '#ffbb56', 'line-width': 2 } },
            { id: 'choice', type: 'line', source: 'coverage', filter: ['==', ['id'], -1],
              paint: { 'line-color': '#ffed79', 'line-width': 3 } },
          ],
        },
      })
    } catch {
      setWarning('Harita açılamadı. Aylık değerleri listeden inceleyebilirsiniz.')
      return
    }
    view.on('resize', () => overview(view))
    view.on('error', () => setWarning('Harita katmanı yüklenemedi. Aylık değerler yerel dosyadan okunur.'))
    view.once('style.load', () => {
      view.resize()
      overview(view)
      setMap(view)
    })
    view.on('click', 'coverage', e => {
      const id = e.features?.[0]?.id
      if (typeof id === 'number') setSelected(id)
    })
    view.on('mouseenter', 'coverage', () => { view.getCanvas().style.cursor = 'pointer' })
    view.on('mouseleave', 'coverage', () => { view.getCanvas().style.cursor = '' })
    for (const d of districts) {
      const element = document.createElement('button')
      element.className = 'place'
      element.textContent = d.name
      element.dataset.cell = String(d.id)
      element.onclick = () => focus(view, d)
      const left = ['Güroymak', 'Ahlat', 'Mutki'].includes(d.name)
      const anchor = left ? 'right' : d.name === 'Bitlis' ? 'top' : 'left'
      new Marker({ element, anchor }).setLngLat([d.lon, d.lat]).addTo(view)
    }
    return () => { view.remove() }
  }, [])

  useEffect(() => {
    const field = 'm' + month
    map?.setPaintProperty('coverage', 'fill-color', [
      'case', ['==', ['get', field], null], '#69727a',
      ['interpolate', ['linear'], ['get', field],
        0, '#102b51', 25, '#1558a1', 50, '#168bd5', 75, '#71d8ff', 100, '#eefcff'],
    ])
  }, [map, month])

  useEffect(() => {
    map?.setFilter('choice', ['==', ['id'], selected])
    map?.getContainer().querySelectorAll<HTMLButtonElement>('.place').forEach(marker => {
      marker.classList.toggle('center', marker.dataset.cell === String(selected))
    })
  }, [map, selected])

  return <main className="monthly">
    <section className="map" aria-label="Bitlis aylık kar örtüsü haritası">
      <div className="canvas" ref={canvas} />
      {warning && <p className="warning" role="alert">{warning}</p>}
      <div className="tools">
        <button title="Tüm alan" onClick={() => map && overview(map)}><Crosshair size={18}/></button>
        <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
        <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
      </div>
      <div className="legend">
        <strong>{names[month - 1]} · Kar örtüsü</strong>
        <div>%0<span className="cover-scale"/>%100</div>
        <div><span className="cover-missing"/>Veri yok<span className="cover-route"/>Yol</div>
      </div>
    </section>
    <aside>
      {tabs}
      <div className="heading"><h1><Snowflake size={17}/> Aylık kar örtüsü</h1><small>2023–2025</small></div>
      <p className="help">Bir ay ve ilçe seçin. Yüzde, karla kaplı alanın ortalama oranıdır.</p>
      <div className="cover-focus" aria-live="polite">
        <div><strong>{location}</strong><small>{names[month - 1]} · {current.counts[selected]}/3 yıl</small></div>
        <b>{percent(current.values[selected])}</b>
      </div>
      <div className="cover-months">
        {months.map(m => <button key={m.month} aria-pressed={m.month === month}
          onClick={() => setMonth(m.month)} title={names[m.month - 1] + ' · ' + percent(m.values[selected])}>
          {names[m.month - 1].slice(0, 3)}
          <span>{percent(m.values[selected])}</span>
        </button>)}
      </div>
      {district && <SnowfallDays name={district.name} month={month} onMonth={setMonth}/>}
      <div className="heading"><h2>İlçe merkezlerinde kar örtüsü</h2><small>{names[month - 1]}</small></div>
      {districts.map(d => <button className="cover-place" key={d.name}
        aria-pressed={selected === d.id} onClick={() => focus(map, d)}>
        {d.name}
        <span><i style={{ width: (current.values[d.id] ?? 0) + '%' }}/></span>
        <b>{percent(current.values[d.id])}</b>
      </button>)}
      <details className="explain"><summary>Bu oran nasıl hesaplandı?</summary>
      <p className="help">Yaklaşık 5 km’lik hücreler için <a href={snow.doi} target="_blank" rel="noreferrer">NASA GIBS · MODIS Terra</a> aylık
        görüntülerinden hesaplandı. Kar derinliği veya yolun kapanma olasılığını göstermez. Gri hücrelerde geçerli veri yoktur.</p>
      </details>
      <FieldRecords month={month} map={map}/>
    </aside>
  </main>
}
