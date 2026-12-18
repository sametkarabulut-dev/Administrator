// One model in metres for the instanced mesh and its distant canopy texture.
type Point = [number, number, number]
type Face = { points: Point[], green: number[], winter: number[] }
export const treeLimit = 8000

function pineModel() {
  const faces: Face[] = []
  for (let level = 0; level <= 4; level++) {
    const trunk = level === 0
    const count = trunk ? 6 : 12
    const base = trunk ? -1 : 1.5 + (level-1)*1.68
    const radius = trunk ? .29 : 3.4 - level*.49
    const tip: Point = [0,0,trunk ? 5 : base + 3.45]
    const ring: Point[] = Array.from({length:count}, (_,i)=>{
      const angle = Math.PI*2*i/count + level*.71
      const notch = !trunk && i%2
      const r = radius*(notch ? .68 : 1)
      return [Math.cos(angle)*r,Math.sin(angle)*r,base+(notch ? .52 : 0)]
    })
    for (let i=0;i<count;i++) {
      const a=ring[i], b=ring[(i+1)%count]
      const light = .65 + level*.12 + ((a[0]-b[0])*.18 + (a[1]-b[1])*.24)/radius
      const green = (trunk ? [.21,.13,.08] : [.065,.225,.17]).map(v=>v*light)
      const cover = trunk ? 0 : .07*level + (i%2 ? .46 : .03)
      const winter = green.map((v,j)=>v*(1-cover)+[.78,.89,.98][j]*cover*light)
      faces.push({points:[a,b,tip],green,winter})
    }
  }
  return faces
}

export const pine = pineModel()

export function forestPattern(snow:number) {
  // Bake once per snow level. Zooming never regenerates the texture.
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const brush = sprite.getContext('2d')!
  for (const {points,green,winter} of pine) {
    brush.fillStyle = 'rgb('+green.map((v,i)=>Math.round(255*(v+(winter[i]-v)*snow))).join(',')+')'
    brush.beginPath()
    for (const [x,y,z] of points) brush.lineTo(32+x*6,45+y*4.6-z*3.8)
    brush.fill()
  }
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  let seed = 73
  const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296
  const points = Array.from({length:1024},(_,i)=>({
    x: (i%32+random())*8, y: (Math.floor(i/32)+random())*8, width:13+random()*10
  })).sort((a,b)=>a.y-b.y)
  for (const dy of [-size,0,size]) for (const {x,y,width} of points) {
    for (const dx of [-size,0,size]) {
      const u=x+dx-width/2, v=y+dy-width/2
      if (u<size && v<size && u+width>0 && v+width>0) ctx.drawImage(sprite,u,v,width,width)
    }
  }
  return ctx.getImageData(0,0,size,size)
}

// Match the two ground triangles split along the top-left to bottom-right diagonal.
export function heightOnGrid(vertices:number[], nx:number, ny:number, u:number, v:number) {
  const x=Math.max(0,Math.min(1,u))*nx, y=Math.max(0,Math.min(1,v))*ny
  const i=Math.min(nx-1,Math.floor(x)), j=Math.min(ny-1,Math.floor(y))
  const a=x-i, b=y-j, stride=(nx+1)*3
  const k=(j*(nx+1)+i)*3+2
  const corner=vertices[k]*(1-Math.max(a,b))+vertices[k+stride+3]*Math.min(a,b)
  return corner + (a>b ? vertices[k+3]*(a-b) : vertices[k+stride]*(b-a))
}
