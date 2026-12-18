import type { LngLatBounds } from 'maplibre-gl'
import type { Building } from './cityLayer'
import centerBuildings from '../../shared/data/real/city/buildings.geojson?url'

export type XY = [number, number]
export type Road = {
  type: 'Feature'
  properties: { highway: string, oneway?: string, covered?: boolean, state?: string, surface?: string, name?: string, bridge?: string }
  geometry: { type: 'LineString', coordinates: XY[] }
}
export type Land = {
  type: 'Feature'
  properties: { kind: string, covered?: boolean, waterway?: string }
  geometry: { type: 'Polygon', coordinates: XY[][] } | { type: 'MultiPolygon', coordinates: XY[][][] } |
    { type: 'LineString', coordinates: XY[] }
}

export const bounds: [number, number, number, number] = [41.44, 37.91, 43.26, 39.08]
export const districtsUrl = new URL('../../shared/data/real/province/districts.geojson', import.meta.url).href
const land = import.meta.glob<string>('../../shared/data/real/province/land/*/*/*.png',
  { eager: true, query: '?url&no-inline', import: 'default' })
const blocks = import.meta.glob<string>('../../shared/data/real/province/blocks/*.geojson',
  { eager: true, query: '?url&no-inline', import: 'default' })

export function landUrl(key: string) {
  return land['../../shared/data/real/province/land/' + key]
}

export function mapAsset(url: string) {
  const prefix = location.origin + '/province/land/'
  const file = url.startsWith(prefix) && landUrl(url.slice(prefix.length))
  return { url: file ? new URL(file, location.href).href : url }
}

export async function readFeatures<T>(url: string, signal?: AbortSignal): Promise<T[]> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Harita verisi yüklenemedi')
  return (await response.json()).features
}

// 1/8 derecelik her bina dosyasını bir kez oku. Kenardaki binalar için pay bırak.
export function buildingFiles(box: LngLatBounds) {
  const keys: string[] = []
  for (let x = Math.floor((box.getWest() - .004) * 8); x <= (box.getEast() + .004) * 8; x++) {
    for (let y = Math.floor((box.getSouth() - .004) * 8); y <= (box.getNorth() + .004) * 8; y++) {
      const url = blocks['../../shared/data/real/province/blocks/' + x + '-' + y + '.geojson']
      if (url) keys.push(url)
    }
  }
  if (box.getEast() >= 42.005 && box.getWest() < 42.235 && box.getSouth() < 38.545 && box.getNorth() > 38.305) {
    keys.push(centerBuildings)
  }
  return keys
}

// Geometrinin sınırını bir kez hesapla. Yakın çizimde yalnız kesişenleri kullan.
export function spatialIndex<T extends Road | Land | Building>(features: T[]) {
  const entries = features.map(item => {
    let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity
    function visit(points: number[] | number[][] | number[][][] | number[][][][]) {
      if (typeof points[0] === 'number') {
        const [x, y] = points as number[]
        west = Math.min(west, x)
        south = Math.min(south, y)
        east = Math.max(east, x)
        north = Math.max(north, y)
      } else for (const ring of points) visit(ring as number[])
    }
    visit(item.geometry.coordinates)
    return { west, south, east, north, item }
  })
  return (box: LngLatBounds) => {
    const west = box.getWest(), south = box.getSouth(), east = box.getEast(), north = box.getNorth()
    return entries.filter(r => r.east >= west && r.north >= south && r.west <= east && r.south <= north)
      .map(r => r.item)
  }
}

export type CityData = {
  buildings: (box: LngLatBounds) => Building[]
  roads: (box: LngLatBounds) => Road[]
  land: (box: LngLatBounds) => Land[]
  trees: (box: LngLatBounds) => XY[]
  signals?: (box: LngLatBounds) => Road[]
}
