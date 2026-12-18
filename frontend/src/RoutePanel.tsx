import { useBack } from './useBack'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Route } from 'lucide-react'
import { diagram, states } from './snow'
import { loadRoute, type Dashboard } from './routing'
import type { Network } from './api'
import './routing.css'

const RoadMap = lazy(() => import('./RoadMap').then(module => ({ default: module.RoadMap })))
const hours = Array.from({length: 24}, (_, i) => String(i).padStart(2, '0') + ':00')
const factors: Record<string, string> = { tip: 'Yol tipi', kar: 'Kar', ruzgar: 'Rüzgâr', rakim: 'Rakım', buzlanma: 'Buzlanma', gece: 'Gece', camur: 'Çamur' }

export default function RoutePanel({example}: {example?: string}) {
  const withGovernorRules = example === 's4' || example === 's6'
  const [source, setSource] = useState(example === 's6' ? 'K08' : example === 's4' ? 'K15' : example === 'K09' ? 'K09' : 'K06')
  const [vehicle, setVehicle] = useState(example === 'K09' ? 'standart' : '4x4')
  const [hour, setHour] = useState(example === 'gece' ? 3 : example === 'hava' || withGovernorRules ? 5 : 7)
  const [s4, setS4] = useState(withGovernorRules)
  const [filter, setFilter] = useState('')
  const [storm, setStorm] = useState(example === 's1')
  const [selected, setSelected] = useState(example === 'hava' ? 'Y04' : example === 'Y14' ? 'Y14' : '')
  useBack(Boolean(selected), () => setSelected(''))
  const [network, setNetwork] = useState<Network>()
  const [result, setResult] = useState<{query: string, data: Dashboard}>()
  const [error, setError] = useState(false)
  const query = new URLSearchParams({ kaynak: source, arac: vehicle, saat: hours[hour], s1: String(storm), s4: String(s4) }).toString()

  useEffect(() => {
    const request = new AbortController()
    setError(false)
    loadRoute(query, request.signal).then(data => {
      if (request.signal.aborted) return
      setNetwork(previous => previous ?? diagram(data))
      setResult({ query, data })
    }).catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [query])

  const loaded = Boolean(result && network)
  useEffect(() => {
    if (loaded && example && example !== 'gece' && window.innerWidth <= 850)
      document.querySelector('.routing aside')?.scrollIntoView()
  }, [loaded, example])

  if (!result || !network) return <aside>{error ? 'Rota yüklenemedi. Bağlantıyı kontrol edin.' : 'Yol ağı yükleniyor…'}</aside>
  const { settlements, roads, route } = result.data
  const ready = query === result.query && !error
  const names = Object.fromEntries(settlements.map(p => [p.id, p.ad]))
  const ids = (state: string) => roads.filter(r=>r.durum===state).map(r=>r.id)
  const road = roads.find(r=>r.id===selected)
  function choose(id: string) { setSource(id); setSelected('') }
  const visible = roads.filter(r => !filter || r.durum === filter)
  function inspect(id: string) {
    setSelected(id)
    document.querySelector('.routing aside')?.scrollTo(0, 0)
    if (window.innerWidth <= 850) document.querySelector('.routing aside')?.scrollIntoView()
  }
  const path = route.yollar.map(id=>roads.find(r=>r.id===id)!)
  const distance = path.reduce((sum,r)=>sum+r.uzunluk_km,0)
  return <main className="routing snow">
    <Suspense fallback={<div className="map" aria-busy="true" aria-label="Yollar yükleniyor"/>}>
      <RoadMap network={network} closed={ids('kapali')} risky={ids('riskli')} missing={[]}
        selected={selected} affected={[names[source]]} routeIds={ready ? route.yollar : []}
        onRoad={inspect} onPlace={name=>choose(settlements.find(p=>p.ad===name)!.id)}>
        <section className="player">
          <div><strong>15 Ocak 2027</strong>
            <input type="range" min="0" max="23" aria-label="Saat" value={hour} onChange={e=>setHour(+e.target.value)}/>
            <select aria-label="Senaryo saati" value={hour} onChange={e=>setHour(+e.target.value)}>
              {hours.map((h,i)=><option key={h} value={i}>{h}</option>)}
            </select>
          </div>
          <small>{!ready ? error ? 'Güncelleme başarısız' : 'Hesaplanıyor…' :
            ids('acik').length+' açık · '+ids('riskli').length+' riskli · '+ids('kapali').length+' kapalı'}</small>
        </section>
      </RoadMap>
    </Suspense>
    <aside>
      <div className="heading"><h1><Route size={18}/> Hastane rotası</h1><select className="hour-select" aria-label="Rota saati" value={hour} onChange={e=>setHour(+e.target.value)}>
        {hours.map((h,i)=><option key={h} value={i}>{h}</option>)}
      </select></div>
      <p className="hint">Başlangıç, araç veya saat değişince en düşük maliyetli rota hesaplanır.</p>
      <label>Başlangıç
        <select value={source} onChange={e=>choose(e.target.value)}>
          {settlements.map(p=><option key={p.id} value={p.id}>{p.id} · {p.ad}</option>)}
        </select>
      </label>
      <div className="levels">
        {['standart','4x4'].map(v=><button key={v} aria-pressed={v===vehicle}
          onClick={()=>{setVehicle(v);setSelected('')}}>{v==='standart'?'Standart':'4x4 · Ambulans'}</button>)}
      </div>
      <label className="storm"><input type="checkbox" checked={storm} onChange={e=>setStorm(e.target.checked)}/> Fırtına kapanışlarını ekle (S1)</label>
      <label className="storm"><input type="checkbox" checked={s4} onChange={e=>setS4(e.target.checked)}/> Gece ve çamur kurallarını uygula (S4)</label>
      {s4 && <p className="hint">22.00’den 06.00’ya kadar 1800 m ve üstünde +1. Toprak yolda 0 °C üzerinde +1.</p>}
      <section className="journey" aria-live="polite">
        {!ready ? error ? 'Rota güncellenemedi.' : 'Hesaplanıyor…' : !route.hedef ?
          <><b className="alert">ULAŞILAMAZ</b><p>Bu saatte seçilen araçla hastane bağlantısı yok.</p></> :
          <><div className="heading"><b>{names[route.hedef]} Hastanesi</b><strong>Maliyet {route.maliyet?.toLocaleString('tr-TR')}</strong></div>
            <small>{distance.toLocaleString('tr-TR')} km · Riskli yolların maliyeti 1,5 kat</small>
            <div className="legs" aria-label="Yollar ve maliyetleri">{path.map(r=><button key={r.id} onClick={()=>inspect(r.id)}>
              {r.id} · {(r.uzunluk_km*(r.durum==='riskli'?1.5:1)).toLocaleString('tr-TR')}</button>)}</div>
            {!path.length && <p>Başlangıçta hastane var.</p>}
          </>}
      </section>
      {ready && road && <article>
        <button className="dismiss" onClick={() => setSelected('')}>Detayı kapat</button>
        <div className="heading"><b>{road.id} · {road.skor} puan</b><em className={road.durum}>{states[road.durum]}</em></div>
        <p>{names[road.baslangic]} – {names[road.bitis]} · {road.uzunluk_km} km<br/>
          {road.tip} · {road.en_yuksek_rakim_m} m · Kayıt {states[road.manuel]}</p>
        <b>{road.hava_bolgesi} hava bölgesi</b>
        <p>{road.hava.kar_cm} cm kar · {road.hava.ruzgar_kmh} km/sa · {road.hava.sicaklik_c} °C</p>
        <div className="factors">{Object.entries(road.puanlar).map(([k,v])=><small key={k}>{factors[k]} +{v}</small>)}</div>
      </article>}
      <details className="help"><summary>Renkler ve rota maliyeti</summary>
        <p>Sarı halka başlangıcı, mavi hat rotayı gösterir. Standart araç yalnızca açık yolları kullanır. 4x4 riskli yolları da kullanır. En düşük toplam maliyet seçilir.</p>
        <p>0–2 açık, 3–4 riskli, 5 ve üzeri kapalı. Manuel kayıt daha ağırsa korunur. Harita şematiktir.</p>
      </details>
      <h2>Yol riskleri · {visible.length}</h2>
      <p className="hint">Hava ve risk puanını görmek için bir yol seçin.</p>
      <div className="levels">
        {Object.entries({'':'Tümü', ...states}).map(([id,label]) => <button key={id} aria-pressed={id === filter}
          onClick={() => { setFilter(id); setSelected('') }}>{label}</button>)}
      </div>
      {ready && !visible.length && <p>Bu saatte filtreye uygun yol yok.</p>}
      {ready && visible.map(r=><button className="road" key={r.id} onClick={()=>inspect(r.id)}>
        <span>{r.id} · {r.skor} puan<small>{names[r.baslangic]} – {names[r.bitis]}</small></span>
        <em className={r.durum}>{states[r.durum]}</em></button>)}
    </aside>
  </main>
}
