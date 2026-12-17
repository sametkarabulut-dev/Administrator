export type Road = {
  id: string
  start: string
  end: string
  km: number
  geometry: { type: 'LineString', coordinates: number[][] }
}

export type Network = {
  points: Record<string, [number, number]>
  roads: Road[]
  villages?: string[]
}

export async function loadNetwork(): Promise<Network> {
  const response = await fetch('/api/network')
  if (!response.ok) throw new Error('Ağ yüklenemedi')
  return response.json()
}

export async function simulate(closed: string[]): Promise<string[]> {
  const response = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(closed),
  })
  if (!response.ok) throw new Error('Hesaplama başarısız')
  return (await response.json()).unreachable
}
