import type { Dashboard, RiskRoad } from './routing'

type Place = { id:string, ad:string }
type Plan = Dashboard & { hava_verisi: string }
export class QuestionError extends Error {}

function normalize(value:string) {
  return value.toLocaleLowerCase('tr').replaceAll('ı','i').normalize('NFD').replace(/\p{M}/gu,'')
}

const units = ['sifir','bir','iki','uc','dort','bes','alti','yedi','sekiz','dokuz']
const writtenHours = [...units,'on',...units.slice(1).map(u=>'on '+u),'yirmi',...units.slice(1,4).map(u=>'yirmi '+u)]
const hourWords = new RegExp('\\b(saat|sabah|aksam|gece|ogleden sonra)(?: saat)? ('+
  [...writtenHours].reverse().join('|')+"|\\d{1,2})(?:[:.]00)?(?![:.]\\d)(?:\\s*['’]?(?:da|de|ta|te))?\\b",'g')

function readHours(text:string) {
  if (/\b(bucuk\w*|ceyrek\w*|kala|yirmi (?:dort|bes|alti|yedi|sekiz|dokuz)\w*)\b/.test(text))
    throw new QuestionError('Yalnız tam saatler destekleniyor.')
  return text.replace(/\s+/g,' ')
    .replace(/\bgece yarisi(?:nda)?\b/g,'00:00')
    .replace(/\b(?:oglen|ogle vakti)\b(?! (?:saat|\d|on|bir|iki|uc)\b)/g,'12:00')
    .replace(hourWords,(_,period,word)=>{
      let h=Number.isNaN(+word) ? writtenHours.indexOf(word) : +word
      if ((period==='aksam'||period==='ogleden sonra') && h>0 && h<12) h+=12
      if (period==='gece' && h>=8 && h<12) h+=12
      if (period==='gece' && h===12) h=0
      return 'saat '+h+':00'
    })
}

export function parseQuestion(question:string, places:Place[]) {
  const text = readHours(normalize(question))
  const sources = places.filter(p => {
    const name = normalize(p.ad)
    const alias = p.id === 'M' ? 'bitlis(?: merkez)?|merkez' : name
    return new RegExp('\\b(?:'+alias+'|'+normalize(p.id)+')(?:n?[dt][ae](?:n|yim|yiz)?)?\\b').test(text)
  })
  if (sources.length !== 1) throw new QuestionError('Tek bir çıkış yeri yazın. Örneğin Taşlıyamaç veya K06.')
  const times = [...text.matchAll(/\b(?:saat\s*[:=]?\s*(\d{1,2})(?:[:.](\d+))?|(\d{1,2})[:.](\d+)|(\d{1,2})(?=['’]?(?:da|de|ta|te)\b))\b/g)]
  const match = times[0]
  if (times.length !== 1 || !match) throw new QuestionError('Tek bir saat yazın. Örneğin saat 10:00.')
  const hour = match[1] ?? match[3] ?? match[5]
  const minutes = match[2] ?? match[4]
  if (+hour > 23 || (minutes !== undefined && minutes !== '00'))
    throw new QuestionError('00:00 ile 23:00 arasında tam saat belirtin.')
  const ambulance = /\b(?:ambulans\w*|4\s*[x×]\s*4|dort ceker\w*|arazi arac\w*)\b/.test(text)
  const standard = /\b(?:standart|standard|normal|otomobil\w*|binek|arabam\w*|(?:kendi|sahsi) arac\w*)\b/.test(text)
  if (ambulance === standard) throw new QuestionError('Tek bir araç belirtin. Ambulans, 4x4 veya standart araç.')
  return {kaynak:sources[0].id, saat:hour.padStart(2,'0')+':00', arac:ambulance?'4x4':'standart'}
}

const factors:Record<string,string> = {tip:'yol tipi',kar:'kar',ruzgar:'rüzgâr',rakim:'rakım',buzlanma:'buzlanma'}
function explain(r:RiskRoad) {
  const status = {acik:'açık',riskli:'riskli',kapali:'kapalı'}[r.durum]
  const reasons = Object.entries(r.puanlar).filter(([,v])=>v>0).map(([k,v])=>factors[k]+' +'+v)
  if (r.manuel==='kapali') reasons.unshift('yetkili kapattı')
  if (r.manuel==='riskli') reasons.unshift('yetkili riskli işaretledi')
  return r.id+' '+status+' (skor '+r.skor+')'+(reasons.length?' · '+reasons.join(', '):'')
}

export function answer(soru:string, params:ReturnType<typeof parseQuestion>, data:Plan) {
  const {route,roads,settlements,hava_verisi} = data
  const hospital = settlements.find(p=>p.id===route.hedef)
  const path = route.yollar.map(id=>roads.find(r=>r.id===id)!)
  const blocked = (r:RiskRoad) => r.durum==='kapali' || (params.arac==='standart' && r.durum==='riskli')
  // Ulaşılamayan sorguda çıkıştan erişilebilen bileşenin sınırını göster.
  const reached = new Set([params.kaynak])
  const adjacent = (r:RiskRoad) => reached.has(r.baslangic) || reached.has(r.bitis)
  if (!hospital) {
    for (const id of reached) {
      for (const r of roads) {
        if (blocked(r)) continue
        if (r.baslangic===id) reached.add(r.bitis)
        if (r.bitis===id) reached.add(r.baslangic)
      }
    }
  }
  const barriers = hospital && !path.length ? [] : roads.filter(r=>blocked(r) && adjacent(r) &&
    !(reached.has(r.baslangic) && reached.has(r.bitis)))
  const gerekce = path.map(explain)
  if (hospital && !path.length) gerekce.push('Çıkış yerinde hastane var.')
  else {
    for (const r of barriers) gerekce.push(explain(r)+(r.durum==='riskli'?' · standart araç geçemez':''))
    if (!hospital && !barriers.length) gerekce.push('Yol ağında hastane bağlantısı bulunamadı.')
  }
  let cevap = hospital ? hospital.ad+' Hastanesi, '+route.maliyet+' birim maliyet'+
    (path.length?' · '+route.yollar.join(' → '):'') : 'ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok.'
  if (hava_verisi==='son bilinen') cevap = 'Güncel hava alınamadı. Son bilinen hava verisi kullanıldı. '+cevap
  return {soru,cevap,rota:route.yollar,gerekce,hava_verisi,...params,hedef:route.hedef,maliyet:route.maliyet,
    engeller:barriers.map(r=>r.id)}
}
export type Answer = ReturnType<typeof answer> & {model?:string}
