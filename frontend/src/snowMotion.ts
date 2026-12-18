import type { XY } from './province'
import type { Link } from './snow'

export type Section = { points: XY[], length: number, width: number }
export type Operation = { section: Section, time: number }

export function newlyClosed(roads: Link[]) {
  return roads.filter(r => r.scenario === 'kapali' && r.durum !== 'kapali')
}

function distance(a: XY, b: XY) {
  return Math.hypot((b[0]-a[0])*87000, (b[1]-a[1])*111000)
}

// Bir kez mesafe dizisi çıkar. Araçlar ve kar aynı metre aralıklı örnekleri kullanır.
export function workSection(path: XY[], widthAt: (a: XY, b: XY) => number): Section | undefined {
  const offsets = [0]
  for (let i=1; i<path.length; i++) offsets.push(offsets[i-1]+distance(path[i-1],path[i]))
  const total = offsets.at(-1)!
  if (total < 34) return
  const length = Math.min(80, Math.floor(total))
  let best: Section | undefined
  let score = 0
  for (const fraction of [.5,.4,.6,.3,.7,.2,.8,.1,.9]) {
    const start = (total-length)*fraction
    const points: XY[] = []
    let i = 1, width = 0
    for (let m=0; m<=length; m++) {
      const d = start+m
      while (i<path.length-1 && offsets[i]<=d) i++
      const a = path[i-1], b = path[i]
      const t = (d-offsets[i-1])/(offsets[i]-offsets[i-1] || 1)
      points.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t])
      if (m === Math.floor(length*.62)) width = widthAt(a,b)
    }
    const straight = distance(points[0],points[length])/length
    if (width && straight > .85 && straight + width*.01 > score) {
      best = {points, length, width}
      score = straight + width*.01
    }
  }
  return best
}

export const duration = 32
export const driftStart = .49, driftEnd = .85
const clamp = (n: number) => Math.max(0, Math.min(1,n))

// Saniye ve metre cinsinden temsili hareket. Zamanı geri sarmak aynı sahneyi üretir.
export function trafficAt(time: number, length: number) {
  const cover = clamp(time/4)
  const cleared = clamp((time-9)/11)
  const start = length*driftStart, end = length*driftEnd
  const blade = start + (end-start)*cleared + Math.max(0,time-20)*6
  const stop = start-12
  const count = Math.min(5, Math.floor((stop-2)/5.8)+1)
  const cars = Array.from({length: count}, (_,i) => {
    const arrival = 4+i*.95
    const wait = 22+i*.48
    const remaining = Math.max(0,arrival-time)
    const moving = Math.max(0,time-wait)
    const distance = stop-i*5.8-remaining**2*.67+moving**2*1.3
    return {distance, stopped: time>=arrival && time<wait}
  })
  const phase = time<4 ? 'Kar birikiyor' : time<9 ? 'Yol kapalı' :
    time<20 ? 'Kar küreniyor' : time<22 ? 'Kepçe çıkıyor' : 'Geçiş açıldı'
  return {phase, cover, cleared, blade, cars, waiting: cars.filter(c=>c.stopped).length}
}
