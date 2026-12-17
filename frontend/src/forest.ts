// Sabit ve kenarları devam eden doku. Yakında yerini 3B ağaçlara bırakır.
export function forestPattern() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  let seed = 73
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const pines = Array.from({ length: 1250 }, () => ({
    x: random() * size, y: random() * size, height: 10 + random() * 21,
    shade: ['#173f39', '#255448', '#346756', '#214b45'][Math.floor(random() * 4)],
  })).sort((a, b) => a.y - b.y)

  // Sınırı aşan dallar karşı kenardan görünür. Öndeki ağaç en son çizilir.
  for (const dy of [-size, 0, size]) for (const tree of pines) {
    const y = tree.y + dy
    if (y < -10 || y > size + 32) continue
    for (const x of [tree.x - size, tree.x, tree.x + size]) {
      if (x < -24 || x > size + 24) continue
      const scale = tree.height / 24
      ctx.setTransform(scale, 0, 0, scale, x, y)
      ctx.fillStyle = '#102e3959'
      ctx.beginPath()
      ctx.ellipse(4, 1, 9, 3, .32, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#293934'
      ctx.fillRect(-1, -6, 2, 7)
      for (let i = 0; i < 3; i++) {
        const tip = -14 - i * 5
        const r = 7 - i * 1.5
        ctx.fillStyle = tree.shade
        ctx.beginPath()
        ctx.moveTo(0, tip)
        ctx.lineTo(r, tip + 11)
        ctx.lineTo(0, tip + 12)
        ctx.lineTo(-r, tip + 11)
        ctx.fill()
        ctx.fillStyle = '#e4f4efcc'
        ctx.beginPath()
        ctx.moveTo(0, tip)
        ctx.lineTo(r * .46, tip + 6)
        ctx.lineTo(-1, tip + 5)
        ctx.lineTo(-r * .8, tip + 9)
        ctx.fill()
      }
    }
  }
  return ctx.getImageData(0, 0, size, size)
}
