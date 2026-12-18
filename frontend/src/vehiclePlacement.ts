import type {RiskRoad} from './routing'
import type {XY} from './province'

// Temsili küreme önerisi. Kar puanı çıkarılınca da kapalı kalacak yola ekip koyma.
export function clearingSite(road:RiskRoad, points:XY[]) {
  if (road.durum !== 'kapali' || road.manuel === 'kapali' ||
      !(road.puanlar.kar > 0 && road.skor - road.puanlar.kar < 5) || points.length < 3) return
  const i = Math.floor(points.length / 2)
  const center = points[i]
  const next = points[i+1]
  if (center[0] === next[0] && center[1] === next[1]) return
  return {center, angle:heading(center,next)}
}

export function heading(a:XY,b:XY) {
  return Math.atan2(b[1]-a[1],(b[0]-a[0])*Math.cos(a[1]*Math.PI/180))
}
