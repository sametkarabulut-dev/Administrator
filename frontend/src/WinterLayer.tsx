import { useEffect } from 'react'
import { Popup, type Map as View, type ExpressionSpecification, type MapMouseEvent } from 'maplibre-gl'
import meta from '../../shared/data/real/imagery/metadata.json'
import snow from '../../shared/data/real/imagery/snow.jpg'
import roadUrl from '../../shared/data/real/imagery/roads.geojson?url'

type Corner = [number, number]
export const coordinates = meta.coordinates as [Corner, Corner, Corner, Corner]
export const attribution = 'Contains modified Copernicus Sentinel data [2026]'
export const winterScene = { type: 'image' as const, url: snow, coordinates }
export { roadUrl }

export type Segment = {
  road: number, name?: string, state: 'snow' | 'other' | 'unknown', meters: number, covered?: boolean
}

export const roadName = (part: Segment) => part.name || 'Kesim ' + (part.road + 1)
const states = { snow: 'Kar veya buz', other: 'Diğer yüzeyler', unknown: 'Belirsiz' }

// Bir yol birden çok piksel sınıfından geçebilir. Yalnız tıklanan parçayı açıkla.
export function useRoadInspection(map: View | undefined, visible: boolean, onPick?: (name?: string) => void, showState = true) {
  useEffect(() => {
    if (!map || !visible) return
    const popup = new Popup({ offset: 10, closeButton: false, closeOnClick: false, closeOnMove: true })
    function inspect(event: MapMouseEvent) {
      const { x, y } = event.point
      const [hit] = event.target.queryRenderedFeatures([[x-4,y-4],[x+4,y+4]], { layers: ['signal'] })
      popup.remove()
      onPick?.(hit ? roadName(hit.properties as Segment) : undefined)
      if (!hit) return
      const part = hit.properties as Segment
      const state = part.covered ? 'Örtülü geçit · Belirsiz' : states[part.state]
      popup.setLngLat(event.lngLat).setText(showState ? roadName(part) + ' · ' + state : roadName(part)).addTo(event.target)
    }
    map.on('click', inspect)
    return () => { map.off('click', inspect); popup.remove() }
  }, [map, visible, onPick, showState])
}

export const signalColor: ExpressionSpecification = ['match',['get','state'],'snow','#18dcff','other','#ffd07b','#d4b3ff']

export function addSignal(view: View, before?: string) {
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const
  view.addLayer({ layout, id: 'edge', type: 'line', source: 'roads',
    paint: { 'line-width': ['interpolate',['linear'],['zoom'],10,2.4,14,5,18,10], 'line-color': '#151e30', 'line-opacity': .76 } }, before)
  view.addLayer({ layout, id: 'signal', type: 'line', source: 'roads',
    paint: {
      'line-color': signalColor,
      'line-width': ['interpolate',['linear'],['zoom'],10,1.1,14,2.8,18,6],
    } }, before)
}

// Uydu verisi şehir modelinde yalnızca kullanıcı açarsa yüklenir.
export function showWinter(view: View, visible: boolean, roads: boolean) {
  if (!view.getSource('winter')) {
    if (!visible) return
    view.addSource('winter', winterScene)
    view.addLayer({ id: 'winter', type: 'raster', source: 'winter', paint: {
      'raster-opacity': ['interpolate', ['linear'], ['zoom'], 13, 1, 14.5, 0],
    } }, 'street-edge')
    view.addSource('roads', { type: 'geojson', data: roadUrl, attribution })
    addSignal(view, 'footprint')
  }
  view.setLayoutProperty('winter', 'visibility', visible ? 'visible' : 'none')
  for (const id of ['edge','signal']) view.setLayoutProperty(id, 'visibility', visible && roads ? 'visible' : 'none')
}

export function WinterKey({ after = true, roads, city = false, detail = false }: { detail?: boolean, after?: boolean, roads: boolean, city?: boolean }) {
  return <div className="legend winter-key">
    {detail && <strong>Esri · Tarih bilinmiyor<br/></strong>}
    <strong>{detail ? 'Yol renkleri' : 'Sentinel-2B'} · {after ? '9 Kasım' : '10 Ekim'} 2026</strong>
    {after && roads && <>
      <div><i/>Kar veya buz</div>
      <div><i/>Diğer yüzeyler</div>
      <div><i/>Belirsiz veya örtülü</div>
    </>}
    {city && <a href="#uydu">Yol kesimlerini incele ↗</a>}
  </div>
}
