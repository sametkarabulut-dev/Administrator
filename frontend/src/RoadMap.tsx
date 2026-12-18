import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { Crosshair, Minus, Plus } from 'lucide-react'
import { Map, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Network } from './api'

setWorkerUrl(workerUrl)

type Props = {
  network: Network, closed: string[], missing: string[], affected?: string[], routeIds?: string[], risky?: string[]
  selected?: string, onRoad?: (id: string) => void, onPlace?: (name: string) => void
  labels?: Record<string, string>
  children?: ReactNode
}

function frame(view: Map, network: Network) {
  const coords = Object.values(network.points)
  const xs = coords.map(p => p[0]), ys = coords.map(p => p[1])
  const desktop = view.getContainer().clientWidth > 850
  view.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], {
    padding: { left: desktop ? 428 : 38, right: desktop ? 95 : 54,
      top: desktop ? 100 : 65, bottom: network.villages ? (desktop ? 190 : 157) : 56 },
    duration: 0,
  })
}

export function RoadMap({ network, closed, missing, affected, routeIds, risky, selected, onRoad, onPlace, labels, children }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map>()
  const [warning, setWarning] = useState('')
  const [terrain, setTerrain] = useState(false)
  // Saat veya seçim değiştiğinde kamerayı sıfırlamadan güncel tıklama işlemini kullan.
  const interactive = Boolean(onRoad)
  const pickRoad = useEffectEvent((id: string) => onRoad?.(id))

  function toggleTerrain() {
    if (!map) return
    map.setTerrain(terrain ? null : { source: 'elevation', exaggeration: 1.5 })
    map.easeTo({ pitch: terrain ? 0 : 48, duration: 600 })
    setTerrain(!terrain)
  }

  useEffect(() => {
    let view: Map
    try {
      view = new Map({
        container: container.current!,
        attributionControl: { compact: true },
        style: {
          version: 8,
          sources: {
            elevation: {
              type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 13,
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              attribution: 'Mapzen Terrain Tiles',
            },
            satellite: {
              type: 'raster', tileSize: 256,
              tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
              attribution: 'Esri, Vantor, Earthstar Geographics, GIS User Community',
            },
          },
          layers: [
            { id: 'base', type: 'background', paint: { 'background-color': '#223b4d' } },
            { id: 'satellite', source: 'satellite', type: 'raster',
              paint: { 'raster-brightness-max': 0.78, 'raster-saturation': -0.38 } },
          ],
        },
      })
    } catch {
      setWarning('Harita açılamadı. Simülasyonu listeden kullanabilirsiniz.')
      return
    }
    view.on('error', () => setWarning('Altlık eksik'))
    frame(view, network)
    view.on('resize', () => frame(view, network))
    view.on('style.load', () => {
      for (const road of network.roads) {
        view.addSource(road.id, {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: road.geometry },
          attribution: network.villages ? undefined : '© OpenStreetMap contributors · OSRM',
        })
        if (network.villages) {
          view.addLayer({ id: 'route-' + road.id, type: 'line', source: road.id,
            paint: { 'line-color': '#41caff', 'line-width': 12, 'line-opacity': 0 } })
        }
        if (interactive) {
          const hit = 'click-' + road.id
          view.addLayer({ id: hit, type: 'line', source: road.id,
            paint: { 'line-width': 14, 'line-opacity': 0 } })
          view.on('click', hit, () => pickRoad(road.id))
          view.on('mouseenter', hit, () => { view.getCanvas().style.cursor = 'pointer' })
          view.on('mouseleave', hit, () => { view.getCanvas().style.cursor = '' })
        }
        view.addLayer({
          id: road.id, type: 'line', source: road.id,
          paint: { 'line-width': 4, 'line-color': '#4fefd1' },
        })
      }
      setMap(view)
    })
    return () => { view.remove() }
  }, [network, interactive])

  useEffect(() => {
    if (!map) return
    for (const { id } of network.roads) {
      const blocked = closed.includes(id)
      if (network.villages) map.setPaintProperty('route-' + id, 'line-opacity', routeIds?.includes(id) ? .95 : 0)
      map.setPaintProperty(id, 'line-width', id === selected ? 8 : 4)
      map.setPaintProperty(id, 'line-color', blocked ? '#ff554d' : risky?.includes(id) ? '#ffac36' : '#40ed9e')
      map.setPaintProperty(id, 'line-dasharray', blocked ? [2, 1] : [1, 0])
    }
    const markers = Object.entries(network.points).map(([name, coords]) => {
      const village = network.villages?.includes(name)
      const element = document.createElement(onPlace ? 'button' : 'div')
      element.className = village ? 'village' : 'place'
      if (missing.includes(name)) element.classList.add('cut')
      else if (labels ? name === selected : name === 'Bitlis') element.classList.add('center')
      element.textContent = village ? '' : name
      if (labels) {
        const value = document.createElement('b')
        value.textContent = labels[name]
        element.append(value)
      }
      if (network.villages && !village) {
        element.className = 'hospital'
        element.textContent = '+'
        element.dataset.name = name
      }
      if (affected?.includes(name)) element.classList.add('affected')
      element.title = name
      element.setAttribute('aria-label', labels ? name + ' ' + labels[name] : name)
      if (onPlace) element.onclick = () => onPlace(name)
      return new Marker({ element, anchor: network.villages ? 'center' : 'bottom' }).setLngLat(coords).addTo(map)
    })
    return () => { markers.forEach(marker => marker.remove()) }
  }, [map, network, closed, missing, affected, routeIds, risky, selected, onPlace, labels])

  return <section className="map" aria-label="Bitlis güzergâh haritası">
    <div ref={container} className="canvas" />
    {labels ? warning && <div className="model-warning">{warning}</div> : <details className="legend">
      <summary>Harita renkleri{warning && <span className="alert"> · {warning}</span>}</summary>
      {warning && <div>Yerel yol çizgileri kullanılabilir.</div>}
      <div><i />Açık</div>
      {risky && <div><i className="orange"/>Riskli</div>}
      <div><i className="red" />Kapalı</div>
      {network.villages && <><div>+ Hastane</div><div>● Köy · Kırmızıysa izole</div><div>Şematik yollar</div></>}
    </details>}
    <div className="tools">
      <button title="Tüm ağı göster" onClick={() => map && frame(map, network)}><Crosshair size={18}/></button>
      <button aria-pressed={terrain} onClick={toggleTerrain}>{terrain ? '2D' : '3D'}</button>
      <button title="Yakınlaştır" onClick={() => map?.zoomIn()}><Plus size={18}/></button>
      <button title="Uzaklaştır" onClick={() => map?.zoomOut()}><Minus size={18}/></button>
    </div>
    {children}
  </section>
}
