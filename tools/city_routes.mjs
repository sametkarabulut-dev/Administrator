import {readFileSync,writeFileSync} from 'node:fs'
import {streetNetwork,distances} from '../frontend/src/streetGraph.ts'

const read = file=>JSON.parse(readFileSync(new URL('../shared/data/'+file,import.meta.url),'utf8'))
const {points,incoming}=streetNetwork(read('real/province/roads.geojson').features)
const hospitals=read('real/province/locations.json').filter(p=>p.kind==='hospital')
const {merkezler,koyler}=read('competition/yerlesimler.json')
const roads=read('competition/yollar.json')
const distance=(a,b)=>Math.hypot((a[0]-b[0])*87000,(a[1]-b[1])*111000)
const nodes={},paths={}
for (const p of [...merkezler,...koyler]) {
  const name=p.id==='M'?'Bitlis':p.ad
  const site=p.hastane && hospitals.find(h=>h.name.startsWith(name+' ') && !h.name.startsWith('Bitlis Tatvan'))
  const position=site?site.point:[p.lon,p.lat]
  nodes[p.id]=position
}
// Araç yönlerini korumak için her bağlantıyı iki yönde ayrı hesapla.
function nearest(point,allowed) {
  let best=-1, limit=3000
  for(let i=0;i<points.length;i++) {
    const d=distance(point,points[i])
    if(d<limit && allowed(i)){best=i;limit=d}
  }
  return best
}
for (const [id,end] of Object.entries(nodes)) {
  const target=nearest(end,()=>true)
  const {dist,next}=distances(incoming,[target],new Set())
  for (const road of roads) {
    if (road.baslangic!==id && road.bitis!==id) continue
    const from=road.baslangic===id?road.bitis:road.baslangic
    const start=nodes[from]
    const first=nearest(start,i=>Number.isFinite(dist[i]))
    const path=[]
    if (first>=0 && dist[first]<distance(start,end)*4) {
      for(let i=first;i>=0;i=next[i])path.push(points[i])
    }
    paths[from+'-'+id]=path
    console.log(road.id,from,id,path.length,path.length?Math.round(distance(start,path[0])):'-')
  }
}
writeFileSync(new URL('../frontend/src/cityPaths.json',import.meta.url),JSON.stringify({nodes,paths})+'\n')
