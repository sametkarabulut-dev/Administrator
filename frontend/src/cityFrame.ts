import type { LngLatBounds } from 'maplibre-gl'

// Zemin dokusunun kenar payını küçük sürüklemelerde tekrar kullan. Hareket
// bitince yakınlaştırma toleransını düşürerek sokak ayrıntısını koru.
export function coversView(frame: { box: LngLatBounds, zoom: number }, bounds: LngLatBounds,
  zoom: number, moving: boolean) {
  return zoom - frame.zoom <= (moving ? .8 : .125)
    && frame.box.contains(bounds.getNorthWest())
    && frame.box.contains(bounds.getSouthEast())
}
