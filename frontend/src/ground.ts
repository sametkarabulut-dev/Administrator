import { treeLimit, heightOnGrid } from './forest'
import { LngLatBounds, MercatorCoordinate as Mercator, type Map as View } from 'maplibre-gl'
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, ShaderMaterial } from 'three'
import { landUrl, type CityData, type XY } from './province'
import type { Building, CityOptions } from './cityLayer'
import { paintStreets, roadPath } from './surfaceRoads'

const landTiles = new Map<string, HTMLImageElement>()

// Üstten görülen gerçek sınıf renkleri. Ağaç adaylarını aynı koordinat sisteminde seçiyoruz.
function paintLand(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number,
  refresh: () => void) {
  const n = 4096
  ctx.fillStyle = '#baaf84'
  ctx.fillRect(0, 0, width, height)
  for (let x = Math.floor(left * n); x < (left + width) * n; x++) {
    for (let y = Math.floor(top * n); y < (top + height) * n; y++) {
      const key = '12/' + x + '/' + y + '.png'
      const url = landUrl(key)
      if (!url) continue
      let tile = landTiles.get(key)
      if (!tile) {
        tile = new Image()
        tile.src = url
        if (landTiles.size >= 20) landTiles.delete(landTiles.keys().next().value!)
        landTiles.set(key, tile)
      }
      if (tile.naturalWidth) ctx.drawImage(tile, x / n - left, y / n - top, 1/n, 1/n)
      else if (!tile.complete) tile.addEventListener('load', refresh, { once: true })
    }
  }
}

export function groundMaterial(view: View) {
  const canvas = document.createElement('canvas')
  // WebGL dokusunun boyutu ömrü boyunca sabit kalır. Görüş kutusu değişince
  // aynı piksel alanına yeni koordinat dönüşümüyle çizeriz.
  canvas.width = canvas.height = view.getCanvas().clientWidth > 850 ? 3072 : 2048
  const texture = new CanvasTexture(canvas)
  texture.anisotropy = 4
  return new ShaderMaterial({
    // Tek, kesintisiz yüzey önce çizilir. Ardından bina ve ağaçlar derinlik sınamasıyla gelir.
    side: DoubleSide,
    uniforms: { snow: { value: 0 }, storm: {value: 0}, tile: { value: texture }, phase: { value: [0, 0, 1] } },
    vertexShader: `
      varying vec2 coord;
      varying vec3 world;
      void main() {
        coord = uv;
        world = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D tile;
      uniform float snow;
      uniform float storm;
      uniform vec3 phase;
      varying vec2 coord;
      varying vec3 world;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031,.103,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 a = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
                   mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y)-.5;
      }
      void main() {
        vec3 c = texture2D(tile, coord).rgb;
        vec2 p = world.xy * phase.z + phase.xy;
        vec3 normal = normalize(cross(dFdx(world), dFdy(world)));
        normal *= sign(normal.z);
        float light = .82 + .23 * max(0.,dot(normal,normalize(vec3(-.55,.65,1.))));
        float rough = 1. - smoothstep(.08,.40,length(fwidth(p)));
        float grass = smoothstep(.04,.13,c.g-c.b);
        float grain = (hash(floor(p*10.))-.5)*rough*.085;
        float foliage = smoothstep(.01,.09,c.g-c.r);
        c *= 1. - vec3(.12,.10,.02)*foliage;
        float earth = .15*noise(p/17.) + .11*noise(p/3.) + .09*noise(p*2.);
        earth += foliage*(.14*noise(p*.89)+.09*noise(p*3.7))*rough;
        // Keep waterways, painted asphalt and observation lines distinct from the snowpack.
        float soil = smoothstep(.015,.075,c.g-c.b) * (1.-smoothstep(.15,.20,c.r-c.b));
        soil = max(soil, storm * smoothstep(.03,.12,c.g-c.b));
        float drift = smoothstep(.04,.86,snow + earth - .35*(1.-normal.z));
        vec3 powder = mix(vec3(.60,.72,.84), vec3(.96,.98,1.), .65+earth+normal.y*.28);
        c = mix(c, powder, soil*drift);
        c *= light + grain + earth * mix(.20,1.,grass);
        gl_FragColor = vec4(c,1.);
      }`,
  })
}

export type Plot = {
  heightAt: (x: number, y: number) => number
  box: LngLatBounds
  buildings: Building[]
  trees: [number, number, number, number][]
  geometry: BufferGeometry
}

function createTreeMask() {
  const mask = document.createElement('canvas')
  mask.width = mask.height = 512
  return mask.getContext('2d', { willReadFrequently: true })!
}

// Maske yalnızca eşzamanlı çizimde kullanılır. Kamera hareketlerinde aynı tamponu temizle.
let treeMask: CanvasRenderingContext2D | undefined

// Konumları kamera merkezine göre metreye çevirerek yüksek yakınlaştırmada hassasiyeti koru.
export function makeGround(view: View, origin: Mercator, data: CityData, options: CityOptions,
  material: ShaderMaterial, refresh: () => void): Plot {
  const unit = origin.meterInMercatorCoordinateUnits()
  const bounds = view.getBounds()
  const nw = Mercator.fromLngLat(bounds.getNorthWest())
  const se = Mercator.fromLngLat(bounds.getSouthEast())
  const margin = Math.max(25 * unit, (se.x - nw.x) * .09)
  const left = nw.x - margin, top = nw.y - margin
  const width = se.x - left + margin, height = se.y - top + margin
  const box = new LngLatBounds(new Mercator(left, top + height).toLngLat(), new Mercator(left + width, top).toLngLat())
  const buildings = options.buildings || options.trees ? data.buildings(box) : []
  const w = width / unit, h = height / unit
  const tex: CanvasTexture = material.uniforms.tile.value
  const canvas: HTMLCanvasElement = tex.image
  const ctx = canvas.getContext('2d')!
  ctx.reset()
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  paintLand(ctx, left, top, width, height, refresh)
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  function xy([lon, lat]: number[]): XY {
    const p = Mercator.fromLngLat([lon,lat])
    return [(p.x-left)/unit, (p.y-top)/unit]
  }
  function path(rings: number[][][]) {
    const line = new Path2D()
    for (const ring of rings) ring.forEach((p, i) => i ? line.lineTo(...xy(p)) : line.moveTo(...xy(p)))
    return line
  }
  // Sınıfları yumuşatmadan örnekle. Görsel dokudaki geçiş renkleri sınıf sayılmaz.
  const cell = treeMask ??= createTreeMask()
  cell.reset()
  cell.imageSmoothingEnabled = false
  cell.setTransform(512/width, 0, 0, 512/height, 0, 0)
  if (options.trees) paintLand(cell, left, top, width, height, refresh)
  cell.setTransform(512/w, 0, 0, 512/h, 0, 0)
  const land = data.land(box)
  for (const { geometry, properties } of land) {
    if (properties.covered) continue
    if (geometry.type === 'LineString') {
      ctx.strokeStyle = '#498997'
      ctx.lineWidth = properties.waterway === 'river' ? 9 : 2.5
      const river = path([geometry.coordinates])
      ctx.stroke(river)
      cell.lineWidth = ctx.lineWidth + 4
      cell.stroke(river)
    } else {
      ctx.fillStyle = properties.kind === 'water' ? '#3496ac' : properties.kind === 'park' ? '#7b9f62' : '#427653'
      for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
        const area = path(polygon)
        ctx.fill(area, 'evenodd')
        cell.fillStyle = ctx.fillStyle
        cell.fill(area, 'evenodd')
      }
    }
  }

  const roads = options.streets || options.trees ? data.roads(box) : []
  cell.fillStyle = '#000'
  const streetPaths = roads.map(r => ({ properties: r.properties, line: roadPath(r.geometry.coordinates.map(xy)) }))
  paintStreets(ctx, cell, streetPaths, options.streets)
  if (options.winter && options.streets && data.signals) {
    ctx.lineWidth = .9
    for (const part of data.signals(box)) {
      ctx.strokeStyle = part.properties.state === 'snow' ? '#18dcff' :
        part.properties.state === 'other' ? '#ffd07b' : '#d4b3ff'
      ctx.stroke(roadPath(part.geometry.coordinates.map(xy)))
    }
  }
  for (const item of buildings) {
    const footprint = path(item.geometry.coordinates)
    if (options.trees) {
      cell.fill(footprint)
      cell.lineWidth = 4
      cell.stroke(footprint)
    }
    if (!options.buildings || item.properties.osm === 'way/344737956') continue
    const m = item.properties.meters
    ctx.save()
    ctx.fillStyle = '#32343431'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#47433530'
    ctx.stroke(footprint)
    ctx.translate(m*.31, -m*.35)
    ctx.fill(footprint, 'evenodd')
    ctx.restore()
  }

  // Tek üçgen ağı tüm yolları ve zemini aynı kot örneklerine yatırır.
  const nx = Math.min(120, Math.max(16,Math.ceil(w/9)))
  const ny = Math.min(120, Math.max(16,Math.ceil(h/9)))
  const vertices: number[] = [], uv: number[] = [], indices: number[] = []
  // Boylam sütun boyunca, enlem ve metre ölçeği satır boyunca sabittir.
  const columns = Array.from({length:nx+1}, (_, i) => {
    const p = new Mercator(left + width*i/nx, top)
    return { x: (p.x-origin.x)/unit, lng: p.toLngLat().lng }
  })
  for (let j=0; j<=ny; j++) {
    const row = new Mercator(left, top + height*j/ny)
    const point = row.toLngLat()
    const y = (row.y-origin.y)/unit, scale = row.meterInMercatorCoordinateUnits()
    for (let i=0; i<=nx; i++) {
      point.lng = columns[i].lng
      const elevation = view.queryTerrainElevation(point) ?? 0
      vertices.push(columns[i].x, y, elevation*scale/unit)
      uv.push(i/nx,1-j/ny)
      if (i && j) {
        const k = j*(nx+1)+i
        indices.push(k-nx-2, k-nx-1, k, k, k-1, k-nx-2)
      }
    }
  }

  const trees: Plot['trees'] = []
  function plant(x: number, y: number, scale: number) {
    if (trees.length >= treeLimit) return
    const z = heightOnGrid(vertices,nx,ny,x/w,y/h)
    ctx.beginPath()
    ctx.ellipse(x+1.5*scale, y-1.7*scale, 3.4*scale, 1.9*scale, -.72, 0, Math.PI*2)
    ctx.fillStyle = '#12261859'
    ctx.fill()
    trees.push([x+(left-origin.x)/unit, y+(top-origin.y)/unit, z, scale])
  }
  if (options.trees) {
    const cells = cell.getImageData(0,0,512,512).data
    for (const point of data.trees(box)) {
      const [x,y] = xy(point)
      plant(x,y,1.05)
    }
    // Sabit dünya ızgarası sayesinde kamerayı kaydırınca ağaçların yerleri değişmez.
    const step = 1 / 3250000
    const fraction = Math.min(1, treeLimit * step * step / (width * height))
    for (let i = Math.floor(left/step); i*step < left + width; i++) {
      for (let j = Math.floor(top/step); j*step < top + height; j++) {
        const hash = Math.imul(i, 73856093) ^ Math.imul(j, 19349663)
        const seed = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0
        if (seed / 4294967296 >= fraction) continue
        const x = ((i+.07+.86*(seed%97)/97)*step-left)/unit
        const y = ((j+.07+.86*((seed>>>8)%97)/97)*step-top)/unit
        if (x<0 || y<0 || x>=w || y>=h) continue
        const red = cells[(Math.floor(y/h*512)*512+Math.floor(x/w*512))*4]
        if (red === 66 || (red === 123 && seed%13 < 3)) plant(x, y, .89 + (seed%83)/245)
      }
    }
  }
  tex.needsUpdate = true
  material.uniforms.phase.value = [(origin.x*31400000)%4096, (origin.y*31400000)%4096, unit*31400000]

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  const heightAt = (x:number, y:number) => heightOnGrid(vertices,nx,ny,
    (x+(origin.x-left)/unit)/w, (y+(origin.y-top)/unit)/h)
  return { box, buildings, trees, geometry, heightAt }
}
