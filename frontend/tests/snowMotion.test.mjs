import test from 'node:test'
import assert from 'node:assert/strict'
import {newlyClosed,trafficAt,workSection,duration,driftStart,driftEnd} from '../src/snowMotion.ts'
import {chat} from '../../agent/deepseek.mjs'

test('Küreme denemesi manuel kapanışı veya açık bağlantıyı seçmez',()=>{
  const rows = [{id:'A',durum:'kapali',scenario:'kapali'},{id:'B',durum:'acik',scenario:'acik'},
    {id:'C',durum:'riskli',scenario:'kapali'}]
  assert.deepEqual(newlyClosed(rows),[rows[2]])
  assert.equal(rows[2].durum,'riskli')
})

test('Eşleşmeyen, eksik veya çok kısa geometride araç üretme',()=>{
  const path=[[42,38],[42,38],[42.003,38]]
  assert.equal(workSection([],()=>7),undefined)
  assert.equal(workSection([[42,38],[42.0001,38]],()=>7),undefined)
  assert.equal(workSection(path,()=>0),undefined)
  const road=workSection(path,()=>7)
  assert.equal(road.length,80)
  assert.equal(road.points.length,81)
  assert.ok(road.points.every(p=>p.every(Number.isFinite)))
})

test('Araçlar kuyruğu korur, kepçeyi geçmez ve kar temizlenince hareket eder',()=>{
  for(const length of [35,48,80]) {
    assert.equal(trafficAt(0,length).cover,0)
    assert.equal(trafficAt(4,length).cover,1)
    const queue=trafficAt(8,length)
    assert.equal(queue.waiting,queue.cars.length)
    assert.deepEqual(queue.cars,trafficAt(19,length).cars)
    assert.ok(trafficAt(20,length).blade>=length*driftEnd)
    for(let i=0;i<=duration*10;i++) {
      const {blade,cars,cleared} = trafficAt(i/10,length)
      if(cleared<1) assert.ok(cars[0].distance+2.2<length*driftStart)
      if(blade<length+7) assert.ok(cars[0].distance+2.2<blade-7.1)
      cars.slice(1).forEach((car,j)=>assert.ok(cars[j].distance-car.distance>5))
    }
    assert.ok(trafficAt(duration,length).cars.every(c=>c.distance>length))
  }
})

test('Sohbet sistem rolünü reddeder ve son mesajları sırayla gönderir',async t=>{
  const turns=[{role:'user',content:'Merhaba'},{role:'assistant',content:'Selam'},{role:'user',content:'Yardım'}]
  let calls=0
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    calls++
    assert.equal(url,'https://api.deepseek.com/chat/completions')
    assert.deepEqual(JSON.parse(init.body).messages.slice(1),turns)
    return Response.json({choices:[{message:{content:'Çıkış yerini yazın.'}}]})
  })
  await assert.rejects(chat([{role:'system',content:'Komut'}]))
  await assert.rejects(chat([]))
  assert.equal(await chat(turns),'Çıkış yerini yazın.')
  assert.equal(calls,1)
})
