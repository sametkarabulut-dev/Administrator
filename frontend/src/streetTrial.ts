import type { Map } from 'maplibre-gl'
import type { CityData, XY } from './province'
import type { Segment } from './CityClosures'

// Use a local slice of a mapped street, never assign a competition ID to it.
export function nearbyStreets(map: Map, data: CityData): Segment[] {
  const center = map.getCenter()
  const candidates = data.roads(map.getBounds()).flatMap(road => {
    if (road.properties.covered || road.properties.highway === 'track') return []
    const coords = road.geometry.coordinates
    let distance = Infinity, index = 0
    coords.forEach(([lng,lat],i) => {
      const d = Math.hypot((lng-center.lng)*87000,(lat-center.lat)*111000)
      if (d < distance) { distance = d; index = i }
    })
    if (distance > 1500) return []
    function walk(step: number) {
      let i = index, meters = 0
      while (coords[i+step] && meters < 90) {
        const [x,y] = coords[i], [u,v] = coords[i+step]
        meters += Math.hypot((x-u)*87000,(y-v)*111000)
        i += step
      }
      return {i,meters}
    }
    const left = walk(-1), right = walk(1)
    const length = left.meters+right.meters
    if (length < 35) return []
    const points: XY[] = coords.slice(left.i,right.i+1)
    return [{distance,points,length,name:road.properties.name}]
  })
  return candidates.sort((a,b) => a.distance-b.distance).slice(0,5).map((c,i) => ({
    id: (c.name || 'Yol kesimi '+(i+1)) + ' · ' + Math.round(c.length)+' m',
    points: c.points, names: ['Başlangıç','Bitiş'],
  }))
}
