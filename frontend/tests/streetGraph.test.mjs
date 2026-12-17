import test from 'node:test'
import assert from 'node:assert/strict'
import { streetGraph } from '../src/streetGraph.ts'

const a=[42,38], b=[42.001,38], h=[42.002,38], c=[42.001,38.002]
const road=(coordinates,oneway='no')=>({geometry:{coordinates},properties:{oneway,highway:'primary'}})
const sites=[{name:'H',kind:'hospital',point:h},{name:'A',kind:'village',point:a}]
const population=[[...a,30],[...b,12],[45,40,100]]

test('closure reroutes both upstream origins without counting a cell twice',()=>{
  const run=streetGraph([road([a,b,h]),road([b,c,h])],sites,population)
  const r=run([b,h])
  assert.equal(r.coverage,42)
  assert.equal(r.delayedPopulation,42)
  assert.equal(r.cutPopulation,0)
  assert.deepEqual(r.delayed,['A'])
  const example=r.examples.find(x=>x.name==='A')
  assert.deepEqual(example.before.points,[a,b,h])
  assert.deepEqual(example.after.points,[a,b,c,h])
  assert.ok(example.after.meters>example.before.meters)
  assert.equal(run([b,c]).delayedPopulation,0)
})

test('wrong-way detour and prior isolation are excluded',()=>{
  const run=streetGraph([road([a,b,h]),road([h,c,b],'yes')],
    [...sites,{name:'Unmapped',kind:'village',point:[46,42]}],population)
  const r=run([b,h])
  assert.equal(r.cutPopulation,42)
  assert.equal(r.unknown,1)
  assert.deepEqual(r.lost,['A'])
  assert.equal(r.examples[0].after,undefined)
})

test('a second hospital may take over, and only the selected edges close',()=>{
  const second={name:'C',kind:'hospital',point:c}
  const run=streetGraph([road([a,b,h]),road([b,c])],[...sites,second],population)
  const r=run([b,h])
  const example=r.examples.find(x=>x.name==='A')
  assert.equal(example.before.hospital,'H')
  assert.equal(example.after.hospital,'C')
  assert.equal(run([a,b]).cutPopulation,30)
})

test('crossing lines without a shared node do not create a junction',()=>{
  const r=streetGraph([road([a,h]),road([[42.001,37.999],c])],sites,population)([a,h])
  assert.deepEqual(r.lost,['A'])
})
