import { MercatorCoordinate, type Map as View } from 'maplibre-gl'
import {
  BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide, Float32BufferAttribute, Group,
  InstancedMesh, Matrix4, MeshBasicMaterial,
} from 'three'
import type { Plot } from './ground'

// İki biçim ve renk çeşitliliği görseldir. Kaynaklar ağaç türlerini belirtmez.
function treeGeometry(conifer: boolean) {
  const trunk = new CylinderGeometry(.12, .25, 5, 6, 1, true).rotateX(Math.PI/2).translate(0,0,1.35).toNonIndexed()
  const crown = new DodecahedronGeometry(1)
  const layers = conifer
    ? [0,1,2].map(i => new CylinderGeometry(.03, 2.65-i*.45, 4.7, 9, 1).rotateX(Math.PI/2)
      .translate(0,0,4.1+i*1.72).toNonIndexed())
    : [crown.clone().scale(2.4,2,2.5).translate(-.82,0,4.26),
      crown.clone().scale(2.1,2.5,2.3).translate(1,.32,4.62), crown.scale(2,1.9,2.4).translate(.18,-.27,6.2)]
  const xyz: number[] = [], rgb: number[] = [], powder: number[] = []
  for (const part of [trunk, ...layers]) {
    const { position: p, normal: n } = part.attributes
    const tint = part === trunk ? [.23,.12,.05] : conifer ? [.045,.15,.083] : [.09,.25,.072]
    for (let i = 0; i < p.count; i++) {
      xyz.push(p.getX(i), p.getY(i), p.getZ(i))
      const light = .47 + .12 * Math.min(6,p.getZ(i)) + .38*n.getZ(i) - .14*n.getX(i) + .18*n.getY(i)
      rgb.push(...tint.map(v => v*light))
      const cover = part === trunk ? 0 : Math.min(1, Math.max(0, n.getZ(i)*1.6 + .18))
      powder.push(...tint.map((v,j) => (v*(1-cover) + [.56,.67,.83][j]*cover)*light))
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(xyz,3))
  geometry.setAttribute('color', new Float32BufferAttribute(rgb,3))
  geometry.userData = {rgb, powder}
  return geometry
}

// Her ağacı ayrı çizmek yerine iki ağın konum ve boyutlarını güncelle.
export function createTrees() {
  const mesh = new Group()
  const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
  const shapes = [false,true].map(pine => new InstancedMesh(treeGeometry(pine), material, 12000))
  for (const shape of shapes) {
    shape.frustumCulled = false
    shape.count = 0
    mesh.add(shape)
  }
  const matrix = new Matrix4(), tint = new Color()
  function update(view: View, origin: MercatorCoordinate, trees: Plot['trees']) {
    const unit = origin.meterInMercatorCoordinateUnits()
    for (const shape of shapes) shape.count = 0
    for (const [x,y,s] of trees) {
      const shape = shapes[(s*23.7)%1 < .29 ? 1 : 0]
      if (shape.count === shape.instanceMatrix.count) continue
      const i = shape.count++
      const p = new MercatorCoordinate(origin.x+x*unit, origin.y+y*unit)
      const z = (view.queryTerrainElevation(p.toLngLat()) ?? 0) * p.meterInMercatorCoordinateUnits() / unit
      const seed = (s*13.5)%1
      matrix.makeScale(s*(.82+.28*seed), s, s*(.84+.32*seed)).setPosition(x,y,z)
      shape.setMatrixAt(i, matrix)
      shape.setColorAt(i, tint.setRGB(.55+seed, .66+.48*seed, .72+.25*seed))
    }
    for (const shape of shapes) {
      shape.instanceMatrix.needsUpdate = true
      if (shape.instanceColor) shape.instanceColor.needsUpdate = true
    }
  }
  function dispose() {
    material.dispose()
    for (const shape of shapes) {
      shape.geometry.dispose()
      shape.dispose()
    }
  }
  let previous = -1
  function setSnow(amount: number) {
    if (amount === previous) return
    previous = amount
    for (const {geometry} of shapes) {
      const {rgb, powder} = geometry.userData
      const color = geometry.attributes.color
      for (let i = 0; i < rgb.length; i++) color.array[i] = rgb[i] + (powder[i]-rgb[i])*amount
      color.needsUpdate = true
    }
  }
  return { mesh, update, dispose, setSnow }
}
