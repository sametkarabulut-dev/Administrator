import { MercatorCoordinate, type CustomLayerInterface, type Map as CityMap } from 'maplibre-gl'
import { BufferGeometry, Camera, Matrix4, Mesh, Raycaster, Scene, Vector3, WebGLRenderer } from 'three'
import { facadeMaterial, makeBuildings } from './facades'
import { createTrees } from './cityTrees'
import { groundMaterial, makeGround } from './ground'
import { coversView } from './cityFrame'
import type { CityData } from './province'
import { createClearance } from './clearance'
import type { Operation } from './snowMotion'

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
export type CityOptions = { buildings: boolean, trees: boolean, streets: boolean, winter: boolean, snow: number, flat: boolean, selected?: number, operation?: Operation }

// Uzakta MapLibre blokları, yakında tek bir Three.js ağı çizilir.
export function cityLayer(view: CityMap, data: CityData, options: CityOptions) {
  const scene = new Scene()
  const camera = new Camera()
  const material = facadeMaterial()
  const mesh = new Mesh(new BufferGeometry(), material)
  const ground = new Mesh(new BufferGeometry(), groundMaterial(view))
  const trees = createTrees()
  ground.renderOrder = -1
  mesh.frustumCulled = ground.frustumCulled = false
  scene.add(ground, mesh, trees.mesh)
  let renderer: WebGLRenderer
  let origin = MercatorCoordinate.fromLngLat(view.getCenter())
  const local = new Matrix4()
  let dirty = true, removed = false
  let clearance: ReturnType<typeof createClearance> | undefined
  let heightAt: ReturnType<typeof makeGround>['heightAt']
  let frame: { box: ReturnType<CityMap['getBounds']>, zoom: number, time: number } | undefined

  function refresh() {
    if (removed) return
    dirty = true
    view.triggerRepaint()
  }

  function rebuild(center: MercatorCoordinate) {
    origin = center
    const scale = center.meterInMercatorCoordinateUnits()
    local.makeScale(scale, scale, scale).setPosition(center.x, center.y, 0)
    const plot = makeGround(view, origin, data, options, ground.material, refresh)
    heightAt = plot.heightAt
    clearance?.align(origin, heightAt)
    ground.geometry.dispose()
    ground.geometry = plot.geometry
    mesh.geometry.dispose()
    mesh.visible = options.buildings
    mesh.geometry = makeBuildings(options.buildings ? plot.buildings : [], view, origin)
    trees.update(plot.trees)
    frame = { box: plot.box, zoom: view.getZoom(), time: performance.now() }
    dirty = false
  }

  function onData(event: { sourceId?: string }) {
    if (event.sourceId === 'ground' && view.isSourceLoaded('ground')) refresh()
  }

  function onMoveEnd() {
    if (options.flat || view.getZoom() < DETAIL_ZOOM) return
    if (dirty || !frame || !coversView(frame, view.getBounds(), view.getZoom(), false)) refresh()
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
      view.on('moveend', onMoveEnd)
      view.on('sourcedata', onData)
    },
    render(_, args) {
      if (options.flat || view.getZoom() < DETAIL_ZOOM) return
      // Uzun sürükleme ya da tekerlek hareketinde önceki yüzeyin kenarı görünmesin.
      const zoom = view.getZoom()
      if (frame && view.isMoving() && performance.now() - frame.time > 180 && frame.box.contains(view.getCenter())) {
        if (!coversView(frame, view.getBounds(), zoom, true)) {
          rebuild(MercatorCoordinate.fromLngLat(view.getCenter()))
        }
      } else if (dirty && !view.isMoving()) rebuild(MercatorCoordinate.fromLngLat(view.getCenter()))
      if (!ground.geometry.index) return
      const job = options.operation
      if (clearance?.section !== job?.section) {
        clearance?.dispose()
        clearance = job && createClearance(scene, job.section)
        clearance?.align(origin, heightAt)
      }
      if (job) clearance?.update(job.time)
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(local)
      trees.setSnow(options.snow)
      ground.material.uniforms.snow.value = options.snow
      ground.material.uniforms.storm.value = job ? .94 : 0
      material.uniforms.snow.value = options.snow
      material.uniforms.selected.value = options.selected ?? -1
      renderer.resetState()
      renderer.clearDepth()
      renderer.render(scene, camera)
    },
    onRemove() {
      view.off('moveend', onMoveEnd)
      view.off('sourcedata', onData)
      material.dispose()
      mesh.geometry.dispose()
      removed = true
      ground.material.uniforms.tile.value.dispose()
      ground.material.dispose()
      ground.geometry.dispose()
      trees.dispose()
      clearance?.dispose()
      renderer.dispose()
    },
  }
  return { layer, pick, refresh }
}
