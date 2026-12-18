import type { Network } from './api'

export const states = { acik: 'Açık', riskli: 'Riskli', kapali: 'Kapalı' }
export type State = keyof typeof states

export type Place = {
  id: string, ad: string, ilce: string, hastane: boolean
  lat: number, lon: number, rakim_m: number, nufus?: number
}

export type Link = {
  id: string, baslangic: string, bitis: string, uzunluk_km: number
  tip: string, en_yuksek_rakim_m: number, hava_bolgesi: string
  durum: State, scenario: State, explanation: string, restored?: string[]
}

type Change = {
  road_id: string, previous: State, current: State
  actor: string, reason: string, timestamp: string
}

export type Analysis = {
  settlements: Place[], roads: Link[], history: Change[], level: number
  isolated: string[], newly_isolated: string[], population: number
  new_population: number, new_closures: number
}

export async function analyze(level: number): Promise<Analysis> {
  if (import.meta.env.MODE === 'jury') return (await import('./offline')).analyze(level)
  const response = await fetch('/api/snow?level=' + level)
  if (!response.ok) throw new Error('Senaryo hesaplanamadı.')
  return response.json()
}

export async function record(id: string, form: FormData) {
  if (import.meta.env.MODE === 'jury') return (await import('./offline')).record(id, form)
  const response = await fetch('/api/roads/' + id, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(form)),
  })
  if (!response.ok) throw new Error('Kayıt başarısız. Ad ve gerekçeyi kontrol edin.')
}

// Yarışma ağında sadece uç noktalar biliniyor. Çizgiler şematiktir.
export function diagram(data: { settlements: Place[], roads: Pick<Link, 'id' | 'baslangic' | 'bitis' | 'uzunluk_km'>[] }): Network {
  const points: Network['points'] = {}
  for (const p of data.settlements) points[p.ad] = [p.lon, p.lat]
  const names = Object.fromEntries(data.settlements.map(p => [p.id, p.ad]))
  return {
    points,
    villages: data.settlements.filter(p => !p.hastane).map(p => p.ad),
    roads: data.roads.map(r => {
      const start = names[r.baslangic], end = names[r.bitis]
      return {
        id: r.id, start, end, km: r.uzunluk_km,
        geometry: { type: 'LineString', coordinates: [points[start], points[end]] },
      }
    }),
  }
}
