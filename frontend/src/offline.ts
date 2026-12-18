// Yalnız statik yayında yüklenir. Veriler temiz yarışma dosyalarından üretilir.
import type { Network } from './api'
import type { Analysis, Link, State } from './snow'
import type { Dashboard, RiskRoad } from './routing'
import storm from '../../shared/data/competition/S1_kapatma_listesi.json' with { type: 'json' }
import real from '../../shared/data/real/bitlis.json' with { type: 'json' }

export async function loadNetwork(): Promise<Network> {
  const points: Network['points'] = {}
  for (const [name, [lon, lat]] of Object.entries(real.points)) points[name] = [lon, lat]
  return { points, roads: real.roads as Network['roads'] }
}

function missing(nodes: string[], roads: { start: string; end: string }[], origins: string[]) {
  const reached = new Set(origins)
  for (const id of reached) {
    for (const road of roads) {
      if (road.start === id) reached.add(road.end)
      if (road.end === id) reached.add(road.start)
    }
  }
  return nodes.filter((n) => !reached.has(n)).sort()
}

export async function simulate(closed: string[]): Promise<string[]> {
  return missing(
    Object.keys(real.points),
    real.roads.filter((r) => !closed.includes(r.id)),
    ['Bitlis'],
  )
}

type Change = Analysis['history'][number]
type Scenario = {
  settlements: Analysis['settlements']
  roads: Omit<Link, 'scenario' | 'explanation'>[]
  forecasts: Record<string, Record<State, [State, string][]>>
  hourly: Record<string, Pick<RiskRoad, 'hava' | 'puanlar' | 'skor' | 'durum'>[]>[]
}

let pending: Promise<Scenario> | undefined
function scenario() {
  return (pending ??= fetch('/scenario.json', { cache: 'no-cache' })
    .then((response) => {
      if (!response.ok) throw Error('Yarışma verisi yüklenemedi.')
      return response.json() as Promise<Scenario>
    })
    .catch((error) => {
      pending = undefined
      throw error
    }))
}

const key = 'kis-kalkani-bitlis-v1'
function changes(): Change[] {
  const raw = localStorage.getItem(key)
  if (!raw) return []
  const rows: unknown = JSON.parse(raw)
  if (
    !Array.isArray(rows) ||
    rows.some(
      (row) => !row || typeof row.road_id !== 'string' || !['acik', 'riskli', 'kapali'].includes(row.current),
    )
  ) {
    throw Error('Tarayıcıdaki yol geçmişi okunamadı.')
  }
  return rows
}
function current(road: Scenario['roads'][number], history: Change[]) {
  return history.find((h) => h.road_id === road.id)?.current ?? road.durum
}

export async function analyze(level: number): Promise<Analysis> {
  const data = await scenario()
  const { settlements } = data
  const nodes = settlements.map((s) => s.id)
  const hospitals = settlements.filter((s) => s.hastane).map((s) => s.id)
  const history = changes()
  const roads: Link[] = data.roads.map((r) => {
    const durum = current(r, history)
    const [scenario, explanation] = data.forecasts[r.id][durum][level]
    return { ...r, durum, scenario, explanation }
  })
  function isolatedBy(field: 'scenario' | 'durum', open?: string) {
    const edges = roads.filter((r) => r[field] !== 'kapali' || r.id === open)
    return missing(
      nodes,
      edges.map((r) => ({ start: r.baslangic, end: r.bitis })),
      hospitals,
    )
  }
  const isolated = isolatedBy('scenario')
  const before = isolatedBy('durum')
  const newly_isolated = isolated.filter((id) => !before.includes(id))
  const count = (ids: string[]) =>
    settlements.reduce((n, s) => n + (ids.includes(s.id) ? (s.nufus ?? 0) : 0), 0)
  for (const r of roads)
    if (r.scenario === 'kapali') {
      const still = isolatedBy('scenario', r.id)
      r.restored = nodes.filter((id) => isolated.includes(id) && !still.includes(id))
    }
  return {
    level,
    settlements,
    roads,
    history,
    isolated,
    newly_isolated,
    population: count(isolated),
    new_population: count(newly_isolated),
    new_closures: roads.filter((r) => r.durum !== 'kapali' && r.scenario === 'kapali').length,
  }
}

export async function record(id: string, form: FormData) {
  const actor = String(form.get('actor') ?? '').trim(),
    reason = String(form.get('reason') ?? '').trim()
  const status = form.get('status') as State
  if (!actor || !reason || !['acik', 'riskli', 'kapali'].includes(status))
    throw Error('Ad, gerekçe ve durum gerekli.')
  const road = (await scenario()).roads.find((r) => r.id === id)
  if (!road) throw Error('Yol bulunamadı.')
  const history = changes()
  const previous = current(road, history)
  if (previous === status) return
  history.unshift({
    road_id: id,
    previous,
    current: status,
    actor,
    reason,
    timestamp: new Date().toISOString(),
  })
  localStorage.setItem(key, JSON.stringify(history))
}

export async function loadRoute(query: string, signal: AbortSignal): Promise<Dashboard> {
  const params = new URLSearchParams(query)
  const source = params.get('kaynak')!
  const time = params.get('saat') ?? ''
  const vehicle = params.get('arac')
  const { settlements, roads: links, hourly } = await scenario()
  signal.throwIfAborted()
  if (
    !settlements.some((p) => p.id === source) ||
    !/^([01]\d|2[0-3]):00$/.test(time) ||
    (vehicle !== '4x4' && vehicle !== 'standart')
  )
    throw Error('Geçersiz rota sorgusu.')
  const hour = Number(time.slice(0, 2))
  const history = changes()
  const scores = hourly[Number(params.get('s4') === 'true')]
  const roads = links.map((r): RiskRoad => {
    const manual =
      params.get('s1') === 'true' && storm.kapatilan_yollar.includes(r.id) ? 'kapali' : current(r, history)
    const weather = scores[r.id][hour]
    const durum =
      manual === 'kapali' || weather.durum === 'kapali'
        ? 'kapali'
        : manual === 'riskli'
          ? 'riskli'
          : weather.durum
    return { ...r, ...weather, manuel: manual, durum }
  })
  const queue = [{ node: source, cost: 0, path: [] as string[] }]
  const seen = new Set<string>()
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost || a.node.localeCompare(b.node))
    const { node, cost, path } = queue.shift()!
    if (seen.has(node)) continue
    seen.add(node)
    if (settlements.some((p) => p.hastane && p.id === node))
      return { settlements, roads, route: { durum: 'OK', hedef: node, maliyet: cost, yollar: path } }
    for (const r of roads) {
      if (r.durum === 'kapali' || (r.durum === 'riskli' && vehicle === 'standart')) continue
      const other = r.baslangic === node ? r.bitis : r.bitis === node ? r.baslangic : null
      if (other && !seen.has(other))
        queue.push({
          node: other,
          cost: cost + r.uzunluk_km * (r.durum === 'riskli' ? 1.5 : 1),
          path: [...path, r.id],
        })
    }
  }
  return { settlements, roads, route: { durum: 'ULAŞILAMAZ', hedef: null, maliyet: null, yollar: [] } }
}
