import type { Analysis, Link, Place } from './snow'

type Route = { km: number, hospital: string, via: string[] }
type Change = { village: Place, before?: Route, after?: Route }
type Network = Pick<Analysis, 'settlements' | 'roads'>

// Yedi hastane aynı anda sıfır mesafeyle başlar. En yakın düğümü seçip
// çift yönlü yollarda ilerle. Metre kullanarak eşit rotaları tutarlı karşılaştır.
function routes(data: Network, toggle?: Link) {
  const edges = new Map(data.settlements.map(p => [p.id, [] as Link[]]))
  for (const road of data.roads) {
    const closed = road.scenario === 'kapali'
    const blocked = road.id === toggle?.id ? !closed : closed
    if (blocked) continue
    edges.get(road.baslangic)!.push(road)
    edges.get(road.bitis)!.push(road)
  }
  const result = new Map<string, Route>()
  for (const p of data.settlements) {
    if (p.hastane) result.set(p.id, { km: 0, hospital: p.id, via: [] })
  }
  while (edges.size) {
    let id = '', best = Infinity
    for (const key of edges.keys()) {
      const distance = result.get(key)?.km ?? Infinity
      if (distance < best) { id = key; best = distance }
    }
    if (!id) break
    const current = result.get(id)!
    for (const road of edges.get(id)!) {
      const next = road.baslangic === id ? road.bitis : road.baslangic
      const km = Math.round((best + road.uzunluk_km) * 1000) / 1000
      if (km < (result.get(next)?.km ?? Infinity)) {
        result.set(next, { km, hospital: current.hospital, via: [road.id, ...current.via] })
      }
    }
    edges.delete(id)
  }
  return result
}

export const people = (changes: Change[]) => changes.reduce((sum, c) => sum + (c.village.nufus ?? 0), 0)

// Her deneme aynı başlangıç ağından yapılır. Başka bir denemenin sonucu taşınmaz.
export function impactRanking(data: Network) {
  const initial = routes(data)
  const villages = data.settlements.filter(p => !p.hastane)
  return data.roads.map(road => {
    const reopening = road.scenario === 'kapali'
    const next = routes(data, road)
    const changes: Change[] = villages.map(village => ({
      village, before: initial.get(village.id), after: next.get(village.id),
    }))
    const access = changes.filter(c => Boolean(c.before) !== Boolean(c.after))
    const detours = changes.filter(c => c.before && c.after && c.before.km !== c.after.km)
    const rerouted = changes.filter(c => c.before && c.after && c.before.km === c.after.km &&
      c.before.via.join() !== c.after.via.join())
    const isolated = changes.filter(c => !c.after)
    return { road, reopening, access, detours, rerouted, isolated,
      population: people(access), delayed: people(detours), alternate: people(rerouted) }
  }).sort((a,b) => b.population - a.population || b.delayed - a.delayed ||
    b.alternate - a.alternate || a.road.id.localeCompare(b.road.id))
}

export type Impact = ReturnType<typeof impactRanking>[number]
