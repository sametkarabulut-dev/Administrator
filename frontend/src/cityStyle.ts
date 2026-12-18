import type { StyleSpecification } from 'maplibre-gl'
import { cityStreets } from './cityStreets'
import { bounds, districtsUrl } from './province'

export const terrain = { source: 'ground', exaggeration: 1 }
const heights = {
  type: 'raster-dem' as const, encoding: 'terrarium' as const, tileSize: 256, bounds, minzoom: 8, maxzoom: 12,
  tiles: [location.origin + '/city/terrain/{z}/{x}/{y}.png'], attribution: 'Mapzen Terrain Tiles',
}
const empty = { type: 'FeatureCollection' as const, features: [] }
export const style: StyleSpecification = {
  version: 8,
  sources: {
    ground: heights,
    relief: { ...heights },
    land: {
      type: 'raster', tileSize: 512, bounds: [41.45, 37.85, 43.30, 39.30], minzoom: 8, maxzoom: 12,
      tiles: [location.origin + '/province/land/{z}/{x}/{y}.png'],
      attribution: '<a href="https://doi.org/10.5281/zenodo.7254221" title="Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium">© ESA WorldCover project 2021</a>',
    },
    satellite: {
      type: 'raster', tileSize: 256, maxzoom: 18,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      attribution: 'Esri, Vantor, Earthstar Geographics, GIS User Community',
    },
    districts: { type: 'geojson', data: districtsUrl },
    landmarks: { type: 'geojson', data: empty },
    streets: {
      type: 'geojson', data: empty, maxzoom: 16,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap katkıcıları</a>',
    },
  },
  layers: [
    { id: 'base', type: 'background', paint: { 'background-color': '#677f75' } },
    { id: 'land', type: 'raster', source: 'land', paint: { 'raster-fade-duration': 0 } },
    { id: 'relief', type: 'hillshade', source: 'relief', maxzoom: 16, paint: {
      'hillshade-exaggeration': .45, 'hillshade-shadow-color': '#253449',
    } },
    { id: 'green', type: 'fill', source: 'landmarks', filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': ['match', ['get','kind'], 'wood','#28564c','park','#7b9f62','#3496ac'],
        'fill-opacity': ['match', ['get','kind'], 'wood', .33, 'park', .22, 1] } },
    { id: 'forest', type: 'fill', source: 'landmarks', filter: ['in', ['get','kind'], ['literal',['wood','park']]],
      paint: { 'fill-pattern': 'pines', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, .45, 11, .72, 15, .85] } },
    { id: 'river', type: 'line', source: 'landmarks', filter: ['all', ['==', ['geometry-type'], 'LineString'],
      ['!', ['has','covered']]], minzoom: 11, paint: { 'line-color': '#498997',
        'line-width': ['interpolate', ['linear'], ['zoom'], 11,.5,16,4] } },
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' },
      paint: { 'raster-brightness-max': .86, 'raster-saturation': -.25 } },
    ...cityStreets,
    { id: 'district-lines', type: 'line', source: 'districts', maxzoom: 13,
      paint: { 'line-color': '#fffbea', 'line-width': 1.6, 'line-dasharray': [4,2] } },
  ],
}
