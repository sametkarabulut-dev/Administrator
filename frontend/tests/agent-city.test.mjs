import test from 'node:test'
import assert from 'node:assert/strict'
import {interpret} from '../../agent/deepseek.mjs'
import roads from '../../shared/data/competition/yollar.json' with {type:'json'}
import geometry from '../src/cityPaths.json' with {type:'json'}

test('all 30 scenario edges have two display directions, Y16 is explicitly schematic',()=>{
  for(const road of roads) {
    for(const [a,b] of [[road.baslangic,road.bitis],[road.bitis,road.baslangic]]) {
      assert.equal(geometry.nodes[a].length,2)
      const path=geometry.paths[a+'-'+b]
      assert.equal(path.length===0,road.id==='Y16')
      assert.ok(path.every(p=>p.length===2 && p.every(Number.isFinite)))
    }
  }
})

test('DeepSeek output cannot change computed route, inject extra fields or override a clear question',async t=>{
  const places=[{id:'K06',ad:'Taşlıyamaç'},{id:'K09',ad:'Gölkenarı'}]
  const params={kaynak:'K06',saat:'10:00',arac:'4x4'}
  const mock={...params,maliyet:999,hedef:'TAT',rota:['Y99']}
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:JSON.stringify(mock)}}]}))
  assert.deepEqual(await interpret('Sabah onda Taşlıyamaç ambulans',places),params)
  mock.kaynak='K09'
  await assert.rejects(interpret('K06 saat 10 ambulans',places))
  mock.kaynak='K06'
  mock.saat='25:00'
  await assert.rejects(interpret('K06 saat 10 ambulans',places))
})
