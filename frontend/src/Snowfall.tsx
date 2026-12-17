import { useEffect, useRef } from 'react'

export function Snowfall() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = canvas.current!
    const ctx = surface.getContext('2d')
    if (!ctx) return
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 32
    const brush = sprite.getContext('2d')!
    const glow = brush.createRadialGradient(16,16,0,16,16,16)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(.36, '#fff')
    glow.addColorStop(.7, '#e1f4ff99')
    glow.addColorStop(1, '#d6edff00')
    brush.fillStyle = glow
    brush.fillRect(0,0,32,32)
    let width = 0, height = 0
    const flakes = Array.from({ length: 2400 }, () => ({
      x: Math.random(), y: Math.random(), z: 1 + Math.random()*5,
      speed: 95 + Math.random()*90, phase: Math.random()*6.28,
    }))
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(2, window.devicePixelRatio)
      width = surface.clientWidth
      height = surface.clientHeight
      surface.width = width*ratio
      surface.height = height*ratio
      ctx.setTransform(ratio,0,0,ratio,0,0)
    })
    resize.observe(surface)
    let frame = 0, last = performance.now()
    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      if (!width || !height || now-last < 30) return
      const dt = Math.min(.08,(now-last)/1000)
      last = now
      ctx!.clearRect(0,0,width,height)
      const wind = 40 + 32*Math.sin(now/2300)
      for (let i = 0; i < Math.min(flakes.length,width*height/790); i++) {
        const f = flakes[i]
        const scale = 1/f.z
        const drift = wind + 33*Math.sin(now/950 + f.phase)
        f.x = (f.x + drift*dt*scale/(width+20) + 1)%1
        f.y = (f.y + f.speed*dt*scale/(height+20))%1
        const size = 1 + 7*scale
        ctx!.globalAlpha = .48 + scale*.5
        ctx!.drawImage(sprite,f.x*(width+20)-10,f.y*(height+20)-10,size,size*1.18)
      }
    }
    frame = requestAnimationFrame(draw)
    return () => { resize.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  return <canvas ref={canvas} className="snowfall" aria-hidden="true"/>
}
