import { MercatorCoordinate, type CustomLayerInterface, type Map as CityMap } from 'maplibre-gl'
import { BufferGeometry, Camera, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3, WebGLRenderer } from 'three'
import { facadeMaterial, makeBuildings } from './facades'
import { makeTrees } from './cityTrees'

export type Building = {
  type: 'Feature'
  id: number
  geometry: { type: 'Polygon', coordinates: number[][][] }
  properties: {
    meters: number, area: number, source: string, kind?: string
    levels?: number, name?: string, osm?: string, group?: string
  }
}

// Kayıtta kat yoksa sadece görünüm için taban alanına bağlı temsili kat adedi.
export function displayHeight({ levels, area, kind }: Building['properties']) {
  if (levels) return levels * 3
  if (kind === 'apartments') return 15
  if (kind === 'industrial') return 7
  if (kind === 'roof') return 3
  return area < 50 ? 3 : area < 120 ? 6 : area < 240 ? 9 : 12
}

export const DETAIL_ZOOM = 16
export type CityOptions = { buildings: boolean, snow: number, flat: boolean, selected?: number }

// Uzakta MapLibre blokları, yakında tek bir Three.js ağı çizilir.
export function cityLayer(view: CityMap, buildings: Building[], options: CityOptions) {
  const scene = new Scene()
  const camera = new Camera()
  const material = facadeMaterial()
  const mesh = new Mesh(new BufferGeometry(), material)
  const trees = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }))
  mesh.frustumCulled = trees.frustumCulled = false
  scene.add(mesh, trees)
  let renderer: WebGLRenderer
  let origin = MercatorCoordinate.fromLngLat(view.getCenter())
  const local = new Matrix4()
  let dirty = true

  function refresh() {
    dirty = true
    view.triggerRepaint()
  }

  function rebuild(center: MercatorCoordinate) {
    origin = center
    const scale = center.meterInMercatorCoordinateUnits()
    local.makeScale(scale, scale, scale).setPosition(center.x, center.y, 0)
    const bounds = view.getBounds()
    const nearby = buildings.filter(item => {
      const [lon, lat] = item.geometry.coordinates[0][0]
      return lon > bounds.getWest() - 0.002 && lon < bounds.getEast() + 0.002 &&
        lat > bounds.getSouth() - 0.002 && lat < bounds.getNorth() + 0.002
    })
    mesh.geometry.dispose()
    mesh.geometry = makeBuildings(nearby, view, origin)
    trees.geometry.dispose()
    trees.geometry = makeTrees(view, origin)
    dirty = false
  }

  function onData(event: { sourceId?: string }) {
    if (event.sourceId === 'ground' && view.isSourceLoaded('ground')) refresh()
  }

  // Tıklanan pikselden görünen ilk çatıya veya cepheye ışın gönder.
  function pick(point: { x: number, y: number }): number | undefined {
    if (!options.buildings || options.flat || view.getZoom() < DETAIL_ZOOM) return
    const { clientWidth, clientHeight } = view.getCanvas()
    const x = 2 * point.x / clientWidth - 1, y = 1 - 2 * point.y / clientHeight
    const inverse = camera.projectionMatrix.clone().invert()
    const start = new Vector3(x, y, -1).applyMatrix4(inverse)
    const direction = new Vector3(x, y, 1).applyMatrix4(inverse).sub(start).normalize()
    const [hit] = new Raycaster(start, direction).intersectObject(mesh)
    if (hit?.face) return mesh.geometry.attributes.building.getX(hit.face.a)
  }

  const layer: CustomLayerInterface = {
    id: 'facades', type: 'custom', renderingMode: '3d',
    onAdd(_, gl) {
      renderer = new WebGLRenderer({ canvas: view.getCanvas(), context: gl })
      renderer.autoClear = false
      view.on('moveend', refresh)
      view.on('sourcedata', onData)
    },
    render(_, args) {
      if (!options.buildings || options.flat || view.getZoom() < DETAIL_ZOOM) return
      const center = MercatorCoordinate.fromLngLat(view.getCenter())
      const moved = Math.hypot(center.x - origin.x, center.y - origin.y)
      if (dirty || moved > origin.meterInMercatorCoordinateUnits() * 160) rebuild(center)
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(local)
      material.uniforms.snow.value = options.snow
      material.uniforms.selected.value = options.selected ?? -1
      renderer.resetState()
      renderer.render(scene, camera)
    },
    onRemove() {
      view.off('moveend', refresh)
      view.off('sourcedata', onData)
      material.dispose()
      mesh.geometry.dispose()
      trees.geometry.dispose()
      trees.material.dispose()
      renderer.dispose()
    },
  }
  return { layer, pick }
}
