import { useEffect, useRef, useState } from 'react'
import { Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Network } from './api'

setWorkerUrl(workerUrl)

type Props = { network: Network, closed: string[], missing: string[] }

export function RoadMap({ network, closed, missing }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map>()
  const [warning, setWarning] = useState('')

  useEffect(() => {
    let view: Map
    try {
      view = new Map({
        container: container.current!,
        bounds: [[41.92, 38.22], [42.75, 38.81]],
        fitBoundsOptions: { padding: 65 },
        style: {
          version: 8,
          sources: {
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
    view.on('error', () => setWarning('Harita katmanı yüklenemedi. Liste kullanılabilir.'))
    view.addControl(new NavigationControl({ showCompass: false }), 'top-left')
    view.on('style.load', () => {
      for (const road of network.roads) {
        view.addSource(road.id, {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: road.geometry },
          attribution: '© OpenStreetMap contributors · OSRM',
        })
        view.addLayer({
          id: road.id, type: 'line', source: road.id,
          paint: { 'line-width': 4, 'line-color': '#4fefd1' },
        })
      }
      setMap(view)
    })
    return () => { view.remove() }
  }, [network])

  useEffect(() => {
    if (!map) return
    for (const { id } of network.roads) {
      const blocked = closed.includes(id)
      map.setPaintProperty(id, 'line-color', blocked ? '#ff705f' : '#4fefd1')
      map.setPaintProperty(id, 'line-dasharray', blocked ? [2, 1] : [1, 0])
    }
    const markers = Object.entries(network.points).map(([name, coords]) => {
      const element = document.createElement('div')
      element.className = 'place' + (missing.includes(name) ? ' cut' : name === 'Bitlis' ? ' center' : '')
      element.textContent = name
      return new Marker({ element, anchor: 'bottom', offset: [0, -6] }).setLngLat(coords).addTo(map)
    })
    return () => { markers.forEach(marker => marker.remove()) }
  }, [map, network, closed, missing])

  return <section className="map" aria-label="Bitlis güzergâh haritası">
    <div ref={container} className="canvas" />
    {warning && <p className="warning">{warning}</p>}
    <div className="legend"><i />Açık <i className="red" />Kapalı</div>
  </section>
}
