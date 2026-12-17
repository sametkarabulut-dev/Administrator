import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'

// OSM kesitinde genişlik yok. Metre değerleri yalnızca çizim içindir.
const mainRoads = ['trunk', 'primary', 'secondary', 'tertiary']
const width: ExpressionSpecification = ['match', ['get', 'highway'],
  ['trunk', 'primary'], 7.5, 'secondary', 6.8, 'tertiary', 6,
  ['service', 'living_street'], 3.4, 4.8]

// Bitlis enleminde z17'de yaklaşık 2,14 piksel/metre. Uzakta ince yollar kaybolmasın.
function roadWidth(extra: number): ExpressionSpecification {
  const meters: ExpressionSpecification = ['+', width, extra]
  return ['interpolate', ['exponential', 2], ['zoom'],
    12, ['*', meters, 0.13], 15, ['*', meters, 0.535], 20, ['*', meters, 17.12]]
}

const line = { type: 'line', source: 'streets', layout: { 'line-cap': 'round', 'line-join': 'round' } } as const

export const cityStreets: LayerSpecification[] = [
  { ...line, id: 'street-edge', minzoom: 10, paint: {
    'line-width': roadWidth(0.8), 'line-color': '#d1c9b9', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 13, .82],
  } },
  { ...line, id: 'streets', minzoom: 12, paint: {
    'line-width': roadWidth(0), 'line-color': '#494945',
    'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 16, 0.88],
  } },
  { ...line, id: 'regional-roads', maxzoom: 13,
    filter: ['in', ['get','highway'], ['literal',mainRoads]],
    paint: { 'line-color': '#66584c', 'line-width': 1.2,
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, .7, 13, 0] } },
  { id: 'street-markings', type: 'line', source: 'streets', minzoom: 16,
    filter: ['in', ['get', 'highway'], ['literal', mainRoads]],
    paint: {
      'line-color': '#f3f1de', 'line-dasharray': [14, 18],
      'line-width': ['interpolate', ['exponential', 2], ['zoom'], 16, 0.35, 20, 3],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0, 17.5, 0.82],
    },
  },
]
