import type { Road, XY } from './province'

type Street = { properties: Road['properties'], line: Path2D }
const widths: Record<string, number> = {
  trunk: 7.5, primary: 7.5, secondary: 6.8, tertiary: 6,
  service: 3.4, living_street: 3.4, track: 3.2,
}

export function streetWidth(highway: string) {
  return widths[highway] ?? 4.8
}

// OSM noktalarındaki keskin dönüşleri sadece çizimde yumuşat.
// Uçlar sabit kalır. Virajın köşeden sapması en fazla 75 cm olur.
export function roadPath(points: XY[]) {
  const line = new Path2D()
  line.moveTo(...points[0])
  for (let i = 1; i < points.length - 1; i++) {
    const [x,y] = points[i]
    const ax = points[i-1][0]-x, ay = points[i-1][1]-y
    const bx = points[i+1][0]-x, by = points[i+1][1]-y
    const a = Math.hypot(ax,ay), b = Math.hypot(bx,by)
    if (!a || !b) continue
    const turn = Math.hypot(ax/a+bx/b, ay/a+by/b)
    const r = Math.min(a*.45, b*.45, 6, 3/turn)
    line.lineTo(x+ax*r/a, y+ay*r/a)
    line.quadraticCurveTo(x,y, x+bx*r/b, y+by*r/b)
  }
  line.lineTo(...points[points.length-1])
  return line
}

// Her geçiş tüm yolları çizer. Böylece kavşaklarda kaldırım asfaltı kesmez.
// Genişlikler ve şerit çizgileri metre cinsinden görsel tahminlerdir.
export function paintStreets(ctx: CanvasRenderingContext2D, cell: CanvasRenderingContext2D,
  streets: Street[], visible: boolean) {
  cell.lineCap = cell.lineJoin = ctx.lineCap = ctx.lineJoin = 'round'
  const roads = streets.filter(s => !s.properties.covered)
    .map(({ properties: p, line }) => {
      const width = streetWidth(p.highway)
      const dirt = p.highway === 'track' || ['unpaved','gravel','dirt','ground'].includes(p.surface ?? '')
      cell.lineWidth = width + 7
      cell.stroke(line)
      return { line, width, dirt, main: width >= 6 && !dirt }
    })
  if (!visible) return

  function stroke(line: Path2D, width: number, color: string) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke(line)
  }
  for (const r of roads) stroke(r.line, r.width + (r.dirt ? .6 : 2.4), r.dirt ? '#938268' : '#958f82')
  for (const r of roads) if (!r.dirt) stroke(r.line, r.width + 2, '#c4beac')
  // Kaldırım taşlarının derzleri yalnız yakın planda seçilir.
  if (ctx.getTransform().a > 4) {
    ctx.lineCap = 'butt'
    ctx.setLineDash([.045, 1.65])
    for (const r of roads) if (!r.dirt) stroke(r.line, r.width + 2, '#948d80')
    ctx.setLineDash([])
    ctx.lineCap = 'round'
  }
  for (const r of roads) if (!r.dirt) stroke(r.line, r.width + .44, '#eee5cf')
  for (const r of roads) stroke(r.line, r.width, r.dirt ? '#b5a17d' : '#424449')
  for (const r of roads) if (r.main) stroke(r.line, r.width - .54, '#efe9d6')
  for (const r of roads) {
    if (!r.dirt) stroke(r.line, r.width - (r.main ? .87 : .32), r.main ? '#4b4e52' : '#5b5d5e')
  }
  ctx.lineCap = 'butt'
  ctx.setLineDash([3,5])
  for (const r of roads) if (r.main) stroke(r.line, .18, '#fff9e6')
  ctx.setLineDash([])
  ctx.lineCap = 'round'
}
