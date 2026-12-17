import { MercatorCoordinate, type Map as MapLibreMap } from 'maplibre-gl'
import { BufferGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute } from 'three'
import trees from '../../shared/data/real/city/trees.json' with { type: 'json' }

// Gövde yerin altından başlar. Three.js'in dikey y eksenini haritanın z eksenine çevir.
const trunk = new CylinderGeometry(0.12, 0.22, 4, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.2).toNonIndexed()
const crown = new DodecahedronGeometry(1).scale(1.85, 1.75, 2.45).translate(0, 0, 4.35)

export function makeTrees(view: MapLibreMap, origin: MercatorCoordinate): BufferGeometry {
  const xyz: number[] = [], rgb: number[] = []
  const bounds = view.getBounds()
  const unit = origin.meterInMercatorCoordinateUnits()
  for (const [i, [lon, lat]] of trees.entries()) {
    if (!bounds.contains([lon, lat])) continue
    const p = MercatorCoordinate.fromLngLat([lon, lat])
    const x = (p.x - origin.x) / unit, y = (p.y - origin.y) / unit
    const z = (view.queryTerrainElevation([lon, lat]) ?? 0) * p.meterInMercatorCoordinateUnits() / unit
    // Konumlar OSM kaydıdır. Boy ve renk görselleştirme için sabit çeşitlenir.
    const seed = (i * 0.618034) % 1
    const scale = 0.77 + seed * 0.48
    for (const part of [trunk, crown]) {
      const { position, normal } = part.attributes
      const tint = part === trunk ? [0.16, 0.09, 0.045] : [0.06 + seed * 0.06, 0.21, 0.07]
      for (let j = 0; j < position.count; j++) {
        xyz.push(x + position.getX(j)*scale, y + position.getY(j)*scale, z + position.getZ(j)*scale)
        // Güneybatıdan gelen ışığı her yüzün rengine kat.
        const light = 0.77 + 0.4*normal.getZ(j) - 0.18*normal.getX(j) + 0.24*normal.getY(j)
        rgb.push(tint[0]*light, tint[1]*light, tint[2]*light)
      }
    }
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  mesh.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  return mesh
}
