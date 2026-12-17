import { MercatorCoordinate, type Map as MapLibreMap } from 'maplibre-gl'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, ShaderMaterial, ShapeUtils, Vector2 } from 'three'
import type { Building } from './cityLayer'

// Yerel x doğuya, y güneye, z yukarı doğru metre cinsinden artar.
export function makeBuildings(items: Building[], view: MapLibreMap, origin: MercatorCoordinate): BufferGeometry {
  const xyz: number[] = [], uv: number[] = [], surface: number[] = []
  const building: number[] = []
  const unit = origin.meterInMercatorCoordinateUnits()
  for (const { id, geometry, properties } of items) {
    const heights: number[] = []
    const rings = geometry.coordinates.map(ring => ring.slice(0, -1).map(([lon, lat]) => {
      const point = MercatorCoordinate.fromLngLat([lon, lat])
      const ground = view.queryTerrainElevation([lon, lat])
      heights.push((ground ?? 0) * point.meterInMercatorCoordinateUnits() / unit)
      return new Vector2((point.x - origin.x) / unit, (point.y - origin.y) / unit)
    }))
    const outline = rings[0]
    if (!outline || outline.length < 3) continue
    // Temel en düşük köşenin altına iner. Çatı bütün köşelerde aynı kotta kalır.
    const base = heights.length ? Math.max(...heights) : 0
    const foot = (heights.length ? Math.min(...heights) : 0) - 3
    const height = properties.meters || 6
    const castle = properties.osm === 'way/344737956'
    const medical = properties.group === 'Hastane' || properties.group === 'Diş sağlığı'
    const style = castle ? 3 : medical ? 2 : properties.group === 'Eğitim' ? 1 : 0
    const seed = (id * 0.618034) % 1
    const pitched = outline.length === 4 && rings.length === 1 && properties.area < 600
      && outline.every((a, i) => ShapeUtils.area([a, outline[(i+1)%4], outline[(i+2)%4]]) * ShapeUtils.area(outline) > 0)
    const peak = base + height
    const eaves = peak - (pitched ? Math.min(2.1, height * 0.22) : 0)
    const floors = Math.max(1, Math.round((eaves - base) / 3))
    const bottom = (foot - base) * floors / (eaves - base)
    const center = outline.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(outline.length)

    function vertex(p: Vector2, z: number, light: number, bays: number, u: number, v: number) {
      xyz.push(p.x, p.y, z)
      uv.push(u, v)
      surface.push(light, bays, seed)
      building.push(id, style)
    }
    for (const ring of rings) {
      const side = Math.sign(ShapeUtils.area(ring)) * (ring === outline ? 1 : -1)
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        const length = a.distanceTo(b)
        if (!length) return
        // Güneye ve batıya bakan cepheler daha aydınlık.
        const sun = -side * (0.8 * (b.x-a.x) + 0.6 * (b.y-a.y)) / length
        const light = 0.81 + 0.2 * sun
        // Kale poligonu sur sınırıdır. İç avluyu bir apartman çatısıyla kapatma.
        if (castle) {
          const za = heights[i], zb = heights[(i + 1) % ring.length]
          vertex(a, za - 3, light, 0, 0, -3)
          vertex(a, za + height, light, 0, 0, height)
          vertex(b, zb + height, light, 0, length, height)
          vertex(a, za - 3, light, 0, 0, -3)
          vertex(b, zb + height, light, 0, length, height)
          vertex(b, zb - 3, light, 0, length, -3)
          return
        }
        const bays = length < 1.9 ? 0 : Math.round(length / 3.1)
        vertex(a, foot, light, bays, 0, bottom)
        vertex(a, eaves, light, bays, 0, floors)
        vertex(b, eaves, light, bays, bays, floors)
        vertex(a, foot, light, bays, 0, bottom)
        vertex(b, eaves, light, bays, bays, floors)
        vertex(b, foot, light, bays, bays, bottom)
        if (pitched) {
          const shade = 0.91 + 0.11 * sun
          vertex(a, eaves, shade, -1, 0, 0)
          vertex(b, eaves, shade, -1, length, 0)
          vertex(center, peak, shade, -1, length / 2, a.distanceTo(center))
        }
      })
    }
    if (!pitched && !castle) {
      // İç halkalar avludur. Çatı üçgenleri bu boşluklara taşmaz.
      const points = rings.flat()
      for (const triangle of ShapeUtils.triangulateShape(outline, rings.slice(1))) {
        for (const i of triangle) {
          const p = points[i]
          vertex(p, peak, 1, -1, p.x - center.x, p.y - center.y)
        }
      }
    }
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  mesh.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  mesh.setAttribute('surface', new Float32BufferAttribute(surface, 3))
  mesh.setAttribute('building', new Float32BufferAttribute(building, 2))
  return mesh
}

export function facadeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { snow: { value: 0 }, selected: { value: -1 } },
    vertexShader: `
      attribute vec3 surface;
      attribute vec2 building;
      varying vec2 block;
      varying vec3 panel;
      varying vec2 cell;
      void main() {
        panel = surface;
        block = building;
        cell = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float snow;
      uniform float selected;
      varying vec2 block;
      varying vec3 panel;
      varying vec2 cell;
      void main() {
        float light = panel.x, bays = panel.y, seed = panel.z;
        vec2 aa = fwidth(cell);
        vec3 color;
        bool medical = block.y > 1.5 && block.y < 2.5;
        if (block.y > 2.5) {
          vec2 rock = cell * vec2(1.1,2.);
          rock.x += .5 * mod(floor(rock.y), 2.);
          float grain = fract(sin(dot(floor(rock),vec2(47.,81.)))*912.);
          color = mix(vec3(.36,.28,.22), vec3(.59,.47,.36), grain);
          color *= .85 + .15 * step(.04, min(fract(rock.x),fract(rock.y)));
        } else if (bays < 0.) {
          vec3 tile = mix(vec3(.34,.36,.40), vec3(.65,.30,.20), smoothstep(.24,.56,seed));
          if (medical) tile = vec3(.23,.39,.49);
          else if (block.y > .5) tile = vec3(.51,.25,.19);
          tile *= 1. - .13 * step(.85, fract(cell.y*3.)) * (1. - smoothstep(.08,.32,aa.y));
          color = mix(tile, vec3(.93,.97,1.), snow);
        } else {
          vec2 f = fract(cell), edge = abs(f - .5);
          float detail = 1. - smoothstep(.24,.68,max(aa.x,aa.y));
          float corner = 1. - smoothstep(.01,.09,min(cell.x,bays-cell.x));
          vec3 stone = mix(vec3(.53,.40,.31), vec3(.78,.64,.49), seed);
          vec3 plaster = mix(vec3(.87,.78,.66), vec3(.96,.94,.89), seed);
          color = (seed < .4 || cell.y < .0) ? stone : plaster;
          if (medical) color = mix(vec3(.92,.93,.94),vec3(.13,.45,.62),step(.85,f.y));
          else if (block.y > .5) color = vec3(.82,.71,.56);
          color *= .84 + .16 * smoothstep(-.1,1.2,cell.y);
          if (bays > 0. && cell.y >= 0.) {
            vec2 pane = medical ? vec2(.45,.26) : vec2(.21,.25);
            vec2 mask = 1. - smoothstep(pane-.02-aa*.5, pane+.02+aa*.5, edge);
            float reflection = fract(sin(dot(floor(cell),vec2(47.,81.))+seed)*912.);
            vec3 glass = mix(vec3(.12,.17,.21),vec3(.38,.48,.57),reflection);
            glass += .15 * f.y + .23 * step(edge.x,.014);
            color *= 1. - .12 * detail * step(f.y,.045);
            color += detail * (.115*corner + (.14+.18*snow)*step(edge.x,.27)*step(abs(f.y-.24),.024));
            color = mix(color,glass,mask.x*mask.y*detail);
          }
        }
        if (abs(block.x - selected) < .5) color = mix(color,vec3(.23,.78,1.),.36);
        gl_FragColor = vec4(color * light, 1.);
      }
    `,
  })
}
