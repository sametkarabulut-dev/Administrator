import type { GeoJSONSource, Map as View } from 'maplibre-gl'
import roadsUrl from '../../shared/data/real/province/roads.geojson?url'
import landUrl from '../../shared/data/real/province/landmarks.geojson?url'
import treePoints from '../../shared/data/real/province/trees.json'
import index from '../../shared/data/real/province/blocks/index.json'
import { siteByBuilding } from './CityPlaces'
import { displayHeight, type Building } from './cityLayer'
import { buildingFiles, readFeatures, spatialIndex, type CityData, type Road, type Land, type XY } from './province'

export const total = 8904 + Object.values(index).reduce((a,b) => a+b, 0)

// Yalnız sürümlü, sabit katmanları paylaş. Binalar ve kar verisi her haritaya özel.
let base: {roads: Road[], land: Land[], index: Pick<CityData, 'roads' | 'land'>} | undefined

export async function loadProvince(view: View, signal: AbortSignal): Promise<CityData> {
  if (!base) {
    const [roads, land] = await Promise.all([readFeatures<Road>(roadsUrl,signal), readFeatures<Land>(landUrl,signal)])
    signal.throwIfAborted()
    base = { roads, land, index: { roads: spatialIndex(roads), land: spatialIndex(land) } }
  }
  signal.throwIfAborted()
  const { roads, land } = base
  view.getSource<GeoJSONSource>('streets')!.setData({ type: 'FeatureCollection', features: roads })
  view.getSource<GeoJSONSource>('landmarks')!.setData({ type: 'FeatureCollection', features: land })
  return {
    buildings: () => [], ...base.index,
    trees: box => (treePoints as XY[]).filter(p => box.contains(p)),
  }
}

// Eski bir isteğin geç gelmesi yeni ilçenin verisini değiştirmesin.
export function visibleBuildings(view: View, data: CityData, signal: AbortSignal,
  refresh: () => void, onError: () => void) {
  const files = new Map<string, Promise<Building[]>>()
  let current = '', features: Building[] = []
  async function update() {
    const urls = view.getZoom() < 13 ? [] : buildingFiles(view.getBounds())
    const key = urls.join('|')
    if (key === current) return
    current = key
    for (const url of files.keys()) if (!urls.includes(url)) files.delete(url)
    try {
      const parts = await Promise.all(urls.map(url => {
        if (!files.has(url)) files.set(url, readFeatures<Building>(url, signal))
        return files.get(url)!
      }))
      if (key !== current || signal.aborted) return
      features = parts.flat()
      for (const { id, properties } of features) {
        properties.meters = displayHeight(properties)
        properties.group = siteByBuilding.get(id)?.group
      }
      data.buildings = spatialIndex(features)
      view.getSource<GeoJSONSource>('buildings')!.setData({ type: 'FeatureCollection', features })
      refresh()
    } catch {
      if (!signal.aborted && key === current) {
        files.clear()
        current = ''
        onError()
      }
    }
  }
  view.on('moveend', update)
  void update()
  return (id: number | string | undefined) => features.find(item => item.id === id)
}
