import { MercatorCoordinate, type CustomLayerInterface, type Map as CityMap } from 'maplibre-gl'
import { BufferGeometry, Camera, Matrix4, Mesh, Scene, WebGLRenderer } from 'three'
import { facadeMaterial, makeBuildings } from './facades'

export type Building = {
  type: 'Feature'
  id: number
  geometry: { type: 'Polygon', coordinates: number[][][] }
  properties: {
    meters: number, area: number, source: string, kind?: string
    levels?: number, name?: string, osm?: string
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
export type CityOptions = { buildings: boolean, snow: number, flat: boolean }

// Uzakta MapLibre blokları, yakında tek bir Three.js ağı çizilir.
export function cityLayer(view: CityMap, buildings: Building[], options: CityOptions): CustomLayerInterface {
  const scene = new Scene()
  const camera = new Camera()
  const material = facadeMaterial()
  const mesh = new Mesh(new BufferGeometry(), material)
  mesh.frustumCulled = false
  scene.add(mesh)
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
    dirty = false
  }

  function onData(event: { sourceId?: string }) {
    if (event.sourceId === 'ground' && view.isSourceLoaded('ground')) refresh()
  }

  return {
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
      renderer.resetState()
      renderer.render(scene, camera)
    },
    onRemove() {
      view.off('moveend', refresh)
      view.off('sourcedata', onData)
      material.dispose()
      mesh.geometry.dispose()
      renderer.dispose()
    },
  }
}
