import test from 'node:test'
import assert from 'node:assert/strict'
import {clearingSite,heading} from '../src/vehiclePlacement.ts'

const points = [[42,38],[42.1,38],[42.2,38]]
const road = {durum:'kapali', manuel:'acik', skor:5, puanlar:{kar:1}}

test('Kepçe, kar puanıyla kapanan yolun üzerinde ve yol yönünde durur',()=>{
  assert.deepEqual(clearingSite(road,points),{center:points[1],angle:0})
  assert.equal(heading([42,38],[42,39]),Math.PI/2)
})

test('Açık, riskli, elle kapalı veya kar olmasa da kapalı yolda kepçe yok',()=>{
  for (const override of [{durum:'acik'},{durum:'riskli'},{manuel:'kapali'},{skor:6},{puanlar:{kar:0}}])
    assert.equal(clearingSite({...road,...override},points),undefined)
})

test('Şematik veya eksik geometride kepçe konumu uydurulmaz',()=>{
  for (const path of [[],points.slice(0,2),[points[0],points[1],points[1]]])
    assert.equal(clearingSite(road,path),undefined)
})
