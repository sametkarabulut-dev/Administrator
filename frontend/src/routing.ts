import type { Link, Place, State } from './snow'

export type RiskRoad = Omit<Link, 'scenario' | 'explanation'> & {
  manuel: State, skor: number, puanlar: Record<string, number>
  hava: { kar_cm: number, sicaklik_c: number, ruzgar_kmh: number }
}
export type Dashboard = {
  settlements: Place[], roads: RiskRoad[]
  route: { durum: string, hedef: string | null, maliyet: number | null, yollar: string[] }
}

export async function loadRoute(query: string, signal: AbortSignal): Promise<Dashboard> {
  if (import.meta.env.MODE === 'jury') return (await import('./offline')).loadRoute(query, signal)
  const response = await fetch('/api/modul2?' + query, { signal })
  if (!response.ok) throw Error('Rota hesaplanamadı.')
  return response.json()
}
