import test from 'node:test'
import assert from 'node:assert/strict'
import { heightOnGrid, pine } from '../src/forest.ts'

test('ağaç zemindeki iki üçgenin yüksekliğini izler',()=>{
  const grid = [0,0,10, 1,0,20, 0,1,30, 1,1,50]
  assert.equal(heightOnGrid(grid,1,1,0,0),10)
  assert.equal(heightOnGrid(grid,1,1,1,1),50)
  assert.equal(heightOnGrid(grid,1,1,.5,.5),30)
  assert.equal(heightOnGrid(grid,1,1,.75,.25),25)
  assert.equal(heightOnGrid(grid,1,1,.25,.75),30)
})

test('tek çam modelinin yaz ve kış renkleri aynı üçgenleri kullanır',()=>{
  assert.ok(pine.length>0 && pine.length<=60)
  for (const face of pine) {
    assert.equal(face.points.length,3)
    assert.equal(face.green.length,3)
    assert.equal(face.winter.length,3)
    assert.ok([...face.points.flat(),...face.green,...face.winter].every(Number.isFinite))
  }
})
