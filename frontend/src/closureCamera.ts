import type {Map} from 'maplibre-gl'
import geometry from './cityPaths.json'
import type {XY} from './province'

export const nodes = geometry.nodes as unknown as Record<string,XY>
export const paths = geometry.paths as unknown as Record<string,XY[]>

export function beginFlight(map:Map) {
  map.stop()
  const element=map.getContainer()
  const interrupt=()=>map.stop()
  const events=['pointerdown','wheel','keydown']
  for (const type of events) element.addEventListener(type,interrupt,true)
  map.once('moveend',()=>{ for (const type of events) element.removeEventListener(type,interrupt,true) })
}

// Tek uçuş. Sonraki kaydırma ve yakınlaştırmalar kullanıcıya ait.
export function focusClosure(map:Map,points:XY[]) {
  const center=points[Math.floor(points.length/2)]
  const wide=map.getCanvas().clientWidth>850
  const panel=wide && !map.getContainer().closest('.collapsed')
  beginFlight(map)
  map.flyTo({center,zoom:16.5,pitch:54,bearing:-22,offset:[panel?160:0,wide?-20:-46],
    duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:1700})
  if (!wide) map.getContainer().scrollIntoView({block:'center'})
}
