import test from 'node:test'
import assert from 'node:assert/strict'
import { LngLatBounds } from 'maplibre-gl'
import { coversView } from '../src/cityFrame.ts'

const frame = { box: new LngLatBounds([42,38,43,39]), zoom: 17 }

test('zemin kenar payı içindeki sürüklemeler ağı tekrar kurmaz', () => {
  for (const moving of [true,false]) {
    assert.equal(coversView(frame,frame.box,17,moving),true)
    assert.equal(coversView(frame,new LngLatBounds([42.1,38.2,42.9,38.95]),17,moving),true)
    for (const limits of [[41.99,38,43,39],[42,37.99,43,39],[42,38,43.01,39],[42,38,43,39.01]]) {
      assert.equal(coversView(frame,new LngLatBounds(limits),17,moving),false)
    }
  }
})

test('yakınlaştırma durduğunda düşük çözünürlüklü zemin yenilenir', () => {
  assert.equal(coversView(frame,frame.box,17.5,true),true)
  assert.equal(coversView(frame,frame.box,17.5,false),false)
  assert.equal(coversView(frame,frame.box,18,true),false)
})
