import test from 'node:test'
import assert from 'node:assert/strict'
import { answer, parseQuestion, QuestionError } from '../src/decision.ts'
import locations from '../../shared/data/competition/yerlesimler.json' with {type:'json'}

const places = [...locations.merkezler,...locations.koyler]
const ask = text=>parseQuestion(text,places)

test('S4 yalnız açıkça istendiğinde uygulanır',()=>{
  const q = 'Sarıçiçek köyünden saat 05:00’te ambulans çıkarsa hangi hastaneye gider?'
  assert.equal(ask(q).s4,undefined)
  assert.equal(ask('S4 geçerli. '+q).s4,'true')
  assert.equal(ask('Valilik kararına göre '+q).s4,'true')
  assert.throws(()=>ask('S4 hariç '+q),QuestionError)
})

test('Turkish suffixes and all 23 places, 24 hours and both vehicle classes',()=>{
  for (const place of places) for(let h=0;h<24;h++) for(const arac of ['4x4','standart']) {
    const saat = String(h).padStart(2,'0')+':00'
    assert.deepEqual(ask(place.ad+"’dan saat "+saat+"’da "+arac+" ile hastane?"),{kaynak:place.id,saat,arac})
  }
  assert.deepEqual(ask("Saat 10:00'da Taşlıyamaç'tan ambulans çıkarsa hangi hastaneye gider, hangi yoldan?"),
    {kaynak:'K06',saat:'10:00',arac:'4x4'})
  assert.equal(ask('tasliyamac saat 7 ambulans').kaynak,'K06')
})

test('offline fallback handles written Turkish hours and rejects fractions',()=>{
  assert.equal(ask('Sabah saat onda Taşlıyamaç köyünden bir ambulans çıkacak').saat,'10:00')
  assert.equal(ask('K06 akşam yedide ambulans').saat,'19:00')
  assert.equal(ask('K06 saat yirmi üçte ambulans').saat,'23:00')
  assert.equal(ask('K06 gece on ikide ambulans').saat,'00:00')
  assert.throws(()=>ask('K06 saat on buçukta ambulans'),QuestionError)
})

test('rejects ambiguous or missing inputs instead of inventing defaults',()=>{
  for(const q of ['K06 ambulans','K06 saat 11','K06 24:00 ambulans','K06 04:30 ambulans','K06 K09 10:00 ambulans',
    'K06 saat 10 ve saat 11 ambulans','K06 saat 7 standart mı ambulans mı','Bilinmeyen saat 10 ambulans'])
    assert.throws(()=>ask(q),QuestionError)
})

test('uses cost and score verbatim, explains the unreachable boundary and stale weather',()=>{
  const params=ask('K06 03:00 standart')
  const data={settlements:places,hava_verisi:'son bilinen',roads:[
    {id:'A',baslangic:'K06',bitis:'K07',durum:'acik',skor:0,puanlar:{}},
    {id:'B',baslangic:'K07',bitis:'M',durum:'kapali',manuel:'kapali',skor:1,puanlar:{kar:1}},
    {id:'C',baslangic:'K06',bitis:'M',durum:'riskli',skor:4,puanlar:{kar:3,tip:1}},
  ],route:{hedef:null,maliyet:null,yollar:[]}}
  const result=answer('soru',params,data)
  assert.equal(result.maliyet,null)
  assert.match(result.cevap,/Son bilinen.*ULAŞILAMAZ/)
  assert.match(result.gerekce[0],/B kapalı.*skor 1.*yetkili/)
  assert.match(result.gerekce[1],/C riskli.*standart araç geçemez/)
  data.route={hedef:'M',maliyet:43.5,yollar:['C']}
  const ok=answer('soru',{...params,arac:'4x4'},data)
  assert.equal(ok.maliyet,43.5)
  assert.deepEqual(ok.rota,['C'])
})

test('conversational location, vehicle and time expressions',()=>{
  assert.deepEqual(ask('Bozdağdayım, gece on birde arazi aracımızla hangi hastaneye ulaşırız?'),
    {kaynak:'K15',saat:'23:00',arac:'4x4'})
  assert.deepEqual(ask('catakbasindayim sabah 8 de kendi arabamla hastaneye gidebilir miyim'),
    {kaynak:'K03',saat:'08:00',arac:'standart'})
  assert.equal(ask('K06 akşam 5:00 ambulans').saat,'17:00')
  assert.equal(ask('K06 gece yarısı ambulans').saat,'00:00')
  assert.equal(ask('K06 öğle vakti ambulans').saat,'12:00')
  for (const q of ['K06 akşam 5:30 ambulans','K06 sabah 8 de veya akşam 6 da ambulans',
    'K06 gece yarısı binek mi ambulans mı','K06 akşam ambulans']) assert.throws(()=>ask(q),QuestionError)
})

test('starting at a hospital does not mark unrelated nearby roads as barriers',()=>{
  const params = ask('Hizan için öğleden sonra saat üçte otomobil rotası çıkarır mısın?')
  const result = answer('Hizan',params,{settlements:places,hava_verisi:'güncel',
    roads:[{id:'Y11',baslangic:'HIZ',bitis:'K01',durum:'riskli'}],
    route:{hedef:'HIZ',maliyet:0,yollar:[]}})
  assert.deepEqual(result.engeller,[])
  assert.deepEqual(result.gerekce,['Çıkış yerinde hastane var.'])
})

test('model cannot fill missing, conflicting or malformed inputs', async t=>{
  const { interpret } = await import('../../agent/deepseek.mjs')
  const fields = {kaynak:'K06',saat:'10:00',arac:'4x4'}
  const remote = t.mock.method(globalThis,'fetch', async()=>Response.json({
    choices:[{message:{content:JSON.stringify(fields)}}],
  }))
  for (const q of ['K06 ambulans','K06 saat 10','Saat 10 ambulans','K06 saat 10:30 ambulans',
    'K06 K09 saat 10 ambulans','K06 saat 10 standart mı ambulans mı']) {
    await assert.rejects(interpret(q,places), QuestionError)
  }
  assert.equal(remote.mock.callCount(),0)
  assert.deepEqual(await interpret('K06 saat 10 ambulans',places),fields)
  assert.equal(remote.mock.callCount(),1)
})

test('time parser distinguishes costs, fractions and conflicting times',()=>{
  assert.equal(ask('K12 saat 00.00 ambulansın maliyeti 22.5 birim mi?').saat,'00:00')
  assert.equal(ask('K09 akşam 7 de özel aracımla hangi hastaneye giderim?').saat,'19:00')
  for (const q of ['K06 saat 10:00:30 ambulans', 'K06 akşam yedi veya sekizde ambulans',
    'K06 saat 8 ya da 9 ambulans', 'K06 saat 5 ile 7 arasında ambulans']) {
    assert.throws(()=>ask(q),QuestionError)
  }
})

test('a partial or inconsistent plan cannot become a hospital instruction',()=>{
  const params = ask('K06 saat 10 standart araç')
  const data = {settlements:places,hava_verisi:'güncel',
    roads:[{id:'A',baslangic:'K06',bitis:'M',durum:'acik',skor:1,puanlar:{kar:1}}],
    route:{hedef:'M',maliyet:17,yollar:['A']}}
  assert.equal(answer('örnek',params,data).maliyet,17)
  for (const patch of [{hedef:'K06'}, {hedef:'X'}, {maliyet:null}, {yollar:['Y99']}, {yollar:[]}]) {
    assert.throws(()=>answer('örnek',params,{...data,route:{...data.route,...patch}}),/tutarsız/)
  }
  for (const durum of ['riskli','kapali']) {
    assert.throws(()=>answer('örnek',params,{...data,roads:[{...data.roads[0],durum}]}),/tutarsız/)
  }
})
