import type { Road, XY } from './province'

type Site = {name:string, kind:string, point:number[], district?:string}
type Edge = {from:number, meters:number}
type Tree = {dist:Float64Array, next:Int32Array, target:Int32Array}
type Route = {points:XY[], meters:number, hospital:string}
export type Access = {name:string, before:Route, after?:Route}
export type StreetImpact = {
  examples:Access[], lost:string[], delayed:string[], unknown:number,
  cutPopulation:number, delayedPopulation:number, coverage:number
}

const meters = (a:number[],b:number[]) => Math.hypot((a[0]-b[0])*87000,(a[1]-b[1])*111000)

// Dijkstra runs backwards from hospitals, respecting each street's travel direction.
export function distances(incoming:Edge[][], hospitals:number[], blocked:Set<number>):Tree {
  const dist = new Float64Array(incoming.length).fill(Infinity)
  const next = new Int32Array(incoming.length).fill(-1)
  const target = new Int32Array(incoming.length).fill(-1)
  const heap:{id:number, cost:number}[] = []
  function push(id:number,cost:number) {
    let i = heap.length
    while (i && heap[(i-1)>>1].cost > cost) {
      heap[i] = heap[(i-1)>>1]
      i = (i-1)>>1
    }
    heap[i] = {id,cost}
  }
  hospitals.forEach((id,i) => {
    if (id < 0) return
    dist[id] = 0
    target[id] = i
    push(id,0)
  })
  while (heap.length) {
    const {id,cost} = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      while (2*i+1 < heap.length) {
        let j = 2*i+1
        if (j+1 < heap.length && heap[j+1].cost < heap[j].cost) j++
        if (heap[j].cost >= last.cost) break
        heap[i] = heap[j]
        i = j
      }
      heap[i] = last
    }
    if (cost !== dist[id]) continue
    for (const edge of incoming[id]) {
      const from = edge.from, value = cost+edge.meters
      if (value >= dist[from] || blocked.has(from*incoming.length+id)) continue
      dist[from] = value
      next[from] = id
      target[from] = target[id]
      push(from,value)
    }
  }
  return {dist,next,target}
}

export function streetNetwork(roads:Road[]) {
  const ids = new Map<string,number>()
  const points:XY[] = [], incoming:Edge[][] = []
  function vertex(p:XY) {
    const key = p.join(',')
    const old = ids.get(key)
    if (old !== undefined) return old
    ids.set(key,points.length)
    incoming.push([])
    return points.push(p)-1
  }
  for (const road of roads) {
    if (road.properties.highway === 'track') continue
    const line = road.geometry.coordinates
    for (let i=1; i<line.length; i++) {
      const a = vertex(line[i-1]), b = vertex(line[i])
      const length = meters(line[i-1],line[i])
      if (a === b) continue
      if (road.properties.oneway !== '-1') incoming[b].push({from:a,meters:length})
      if (road.properties.oneway !== 'yes') incoming[a].push({from:b,meters:length})
    }
  }
  const bins = new Map<string,number[]>()
  points.forEach(([x,y],id) => {
    const k = Math.floor(x*100)+','+Math.floor(y*100)
    if (!bins.has(k)) bins.set(k,[])
    bins.get(k)!.push(id)
  })
  function snap(p:number[],limit:number) {
    let best = -1
    const x = Math.floor(p[0]*100), y = Math.floor(p[1]*100)
    for (let i=x-1;i<=x+1;i++) for (let j=y-1;j<=y+1;j++) {
      for (const id of bins.get(i+','+j) ?? []) {
        const d = meters(p,points[id])
        if (d < limit) {limit=d; best=id}
      }
    }
    return best
  }
  return {points,incoming,ids,snap}
}

export function streetGraph(roads:Road[], sites:Site[], population:number[][]) {
  const {points,incoming,ids,snap}=streetNetwork(roads)
  const hospitals = sites.filter(p=>p.kind==='hospital')
  const before = distances(incoming,hospitals.map(p=>snap(p.point,500)),new Set())
  const places = sites.filter(p=>p.kind!=='hospital').map(p=>({
    id:snap(p.point,500), name:p.name+(p.district && p.kind!=='center'?' · '+p.district:'')
  }))
  const weights = new Float64Array(points.length)
  let coverage = 0
  for (const cell of population) {
    const id = snap(cell,250)
    if (id >= 0 && Number.isFinite(before.dist[id])) {
      weights[id] += cell[2]
      coverage += cell[2]
    }
  }
  function route(tree:Tree,id:number):Route {
    const path:XY[] = []
    for (let i=id;i>=0;i=tree.next[i]) path.push(points[i])
    return {points:path,meters:tree.dist[id],hospital:hospitals[tree.target[id]].name}
  }
  return (line:XY[]):StreetImpact => {
    const blocked = new Set<number>()
    const chain = line.map(p=>ids.get(p.join(',')))
    for (let i=1;i<chain.length;i++) {
      const a=chain[i-1], b=chain[i]
      if (a===undefined || b===undefined) throw Error('Kesim yol ağında yok')
      blocked.add(a*points.length+b)
      blocked.add(b*points.length+a)
    }
    const after = distances(incoming,hospitals.map(p=>snap(p.point,500)),blocked)
    const lost:string[]=[], delayed:string[]=[]
    const examples:Access[]=[]
    let cutPopulation=0, delayedPopulation=0, unknown=0
    function example(id:number,name:string) {
      if (!Number.isFinite(before.dist[id])) return
      examples.push({name,before:route(before,id),after:Number.isFinite(after.dist[id]) ? route(after,id) : undefined})
    }
    example(chain[0]!,'Kesimin başlangıcı')
    example(chain[chain.length-1]!,'Kesimin bitişi')
    for (const {id,name} of places) {
      if (!Number.isFinite(before.dist[id])) {unknown++;continue}
      if (after.dist[id] <= before.dist[id]+.01) continue
      if (Number.isFinite(after.dist[id])) delayed.push(name)
      else lost.push(name)
      example(id,name)
    }
    let detour=-1,cut=-1
    for (let i=0;i<weights.length;i++) {
      if (!weights[i] || after.dist[i] <= before.dist[i]+.01) continue
      if (Number.isFinite(after.dist[i])) {
        delayedPopulation += weights[i]
        if (detour<0 || weights[i]>weights[detour]) detour=i
      } else {
        cutPopulation += weights[i]
        if (cut<0 || weights[i]>weights[cut]) cut=i
      }
    }
    if (detour>=0) example(detour,'Yolu uzayan örnek nokta')
    if (cut>=0) example(cut,'Erişimi kesilen örnek nokta')
    return {examples,lost,delayed,unknown,cutPopulation,delayedPopulation,coverage}
  }
}
