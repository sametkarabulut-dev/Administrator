import sites from '../../shared/data/real/province/locations.json'
import populationUrl from '../../shared/data/real/province/population2020.json?url'
import roadsUrl from '../../shared/data/real/province/roads.geojson?url'
import { streetGraph } from './streetGraph'
import type { XY } from './province'

async function json(url:string) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Veri yüklenemedi')
  return response.json()
}

const graph = Promise.all([json(roadsUrl),json(populationUrl)])
  .then(([roads,population]) => streetGraph(roads.features,sites,population))

self.onmessage = async ({data}:MessageEvent<{points:XY[],id:string}>) => {
  try {
    self.postMessage({id:data.id,impact:(await graph)(data.points)})
  } catch {
    self.postMessage({id:data.id,impact:null})
  }
}
