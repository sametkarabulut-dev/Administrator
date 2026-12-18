import { useBack } from './useBack'
import { useEffect, useState } from 'react'
import { ChevronLeft, CloudSnow, History, MapPin, Minus, Pause, Play, Plus, RotateCcw, Route } from 'lucide-react'
import { ImpactPanel } from './ImpactPanel'
import { impactRanking } from './impact'
import { RoadMap } from './RoadMap'
import { analyze, diagram, record, states, type Analysis, type Link, type Place } from './snow'
import type { Network } from './api'

const levels = ['Kayıtlar', 'Hafif', 'Yoğun', 'Tipi']
const watching = new URLSearchParams(location.search).has('izle')
type Places = Record<string, Place>
type Select = (id: string) => void

function roadName(r: Link, places: Places) {
  return places[r.baslangic].ad + ' – ' + places[r.bitis].ad
}

function RoadList({ roads, places, select }: { roads: Link[], places: Places, select: Select }) {
  const [status, setStatus] = useState('')
  const [surface, setSurface] = useState('')
  const [region, setRegion] = useState('')
  const filtered = roads.filter(r =>
    (status === 'new' ? r.scenario === 'kapali' && r.durum !== 'kapali' : !status || r.scenario === status) &&
    (!surface || r.tip === surface) &&
    (!region || r.hava_bolgesi === region))
  return <>
    <div className="filters">
      <select aria-label="Durum" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Durum</option>
        {(status === 'new' || roads.some(r => r.scenario === 'kapali' && r.durum !== 'kapali')) && <option value="new">Yeni kapanan</option>}
        {Object.entries(states).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      <select aria-label="Yol tipi" value={surface} onChange={e => setSurface(e.target.value)}>
        <option value="">Yol tipi</option>
        {[...new Set(roads.map(r => r.tip))].map(t => <option key={t}>{t}</option>)}
      </select>
      <select aria-label="Hava bölgesi" value={region} onChange={e => setRegion(e.target.value)}>
        <option value="">Hava bölgesi</option>
        {[...new Set(roads.map(r => r.hava_bolgesi))].map(t => <option key={t}>{t}</option>)}
      </select>
    </div>
    {!filtered.length && <p>Filtrelere uygun yol yok.</p>}
    {filtered.map(r => <button className="road" key={r.id} onClick={() => select(r.id)}>
      <span>{roadName(r, places)}<small>{r.id} · {r.uzunluk_km.toLocaleString('tr-TR')} km · {r.tip} · {r.hava_bolgesi}</small></span>
      <em className={r.scenario}>{r.scenario === 'kapali' && r.durum !== 'kapali' ? 'Yeni kapalı' : states[r.scenario]}</em>
    </button>)}
  </>
}

function PlacesList({ items, select }: { items: Place[], select: Select }) {
  const [district, setDistrict] = useState('')
  const [sort, setSort] = useState('rakim_m+')
  const key = sort.startsWith('nufus') ? 'nufus' : 'rakim_m'
  const factor = sort.endsWith('+') ? 1 : -1
  const rows = items.filter(p => !district || p.ilce === district)
  rows.sort((a, b) => {
    const x = a[key], y = b[key]
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    return factor * (x - y)
  })
  return <>
    <div className="filters">
      <select aria-label="İlçe" value={district} onChange={e => setDistrict(e.target.value)}>
        <option value="">Tüm ilçeler</option>
        {[...new Set(items.map(p => p.ilce))].map(d => <option key={d}>{d}</option>)}
      </select>
      <select aria-label="Sıralama" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="rakim_m+">Rakım artan</option><option value="rakim_m-">Rakım azalan</option>
        <option value="nufus+">Nüfus artan</option><option value="nufus-">Nüfus azalan</option>
      </select>
    </div>
    {rows.map(p => <button className="road" key={p.id} onClick={() => select(p.id)}>
      <span>{p.ad}<small>{p.ilce} · {p.hastane ? 'Hastane' : 'Köy'}</small></span>
      <span>{p.rakim_m} m<small>{p.nufus == null ? 'Nüfus yok' : p.nufus + ' kişi'}</small></span>
    </button>)}
  </>
}

function RoadDetails({ road, places, save, busy, level }: {
  road: Link, places: Places, save: (form: FormData) => void, busy: boolean, level: number
}) {
  return <article>
    <h2>{roadName(road, places)} <em className={road.scenario}>{states[road.scenario]}</em></h2>
    <p>{road.id} · {road.tip} · {road.uzunluk_km.toLocaleString('tr-TR')} km · {road.hava_bolgesi}<br/>
      En yüksek nokta {road.en_yuksek_rakim_m} m · Kayıt {states[road.durum]}</p>
    <strong>{road.explanation}</strong>
    {road.restored && <p>Tek başına açılırsa hastaneye yeniden erişecek köyler
      {' · '}{road.restored.map(id => places[id].ad).join(', ') || 'Yok'}</p>}
    {watching ? <p>Canlı izleme · Değişiklikler ana bilgisayardan yapılır.</p> :
      level > 0 ? <p>Yol durumunu düzenlemek için Kayıtlar’a dönün.</p> :
      <form onSubmit={e => { e.preventDefault(); save(new FormData(e.currentTarget)) }}>
        <h2>Yol durumunu güncelle</h2>
        <label>Yeni durum<select name="status" defaultValue={road.durum}>
          {Object.entries(states).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>İşlemi yapan<input name="actor" required maxLength={60} placeholder="Ekip adı" /></label>
        <label>Gerekçe<input name="reason" required maxLength={250} placeholder="Örn. Kar birikmesi" /></label>
        <button disabled={busy}>Durumu kaydet</button>
      </form>}
  </article>
}

export default function SnowPanel({example}: {example?: string}) {
  const [data, setData] = useState<Analysis>()
  const [network, setNetwork] = useState<Network>()
  const [tab, setTab] = useState(example === 'yerlesimler' ? 'Yerleşimler' : example === 'gecmis' ? 'Geçmiş' : 'Yollar')
  const [selected, select] = useState(example === 'Y01' || example === 'K09' ? example : '')
  const [exploring, setExploring] = useState(false)
  const [origin, setOrigin] = useState('')
  const [parent, setParent] = useState('')
  useBack(exploring ? 'impact' : selected, () => {
    if (exploring) return toggleImpact(origin)
    select(parent)
    setParent('')
    setMessage('')
  })
  const [preview, setPreview] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [playing, setPlaying] = useState(false)

  async function refresh(level: number, form?: FormData) {
    setBusy(true)
    setMessage('')
    try {
      if (form) await record(selected, form)
      const result = await analyze(level)
      setNetwork(existing => existing ?? diagram(result))
      setData(result)
      if (form) setMessage('Yol kaydı güncel.')
    } catch (e) {
      setPlaying(false)
      setMessage(e instanceof Error ? e.message : 'Sunucuya ulaşılamadı.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { void refresh(0) }, [])
  useEffect(() => {
    if (!watching || !data || busy) return
    let active = true
    const timer = window.setInterval(async () => {
      try {
        const current = await analyze(data.level)
        if (active && current.history.length !== data.history.length) setData(current)
      } catch {
        if (active) setMessage('Bağlantı bekleniyor…')
      }
    }, 2000)
    return () => { active = false; window.clearInterval(timer) }
  }, [busy, data])
  useEffect(() => {
    if (!playing || busy || !data) return
    if (data.level === 3) {
      const finish = window.setTimeout(()=>{
        setPlaying(false)
        if (data.new_closures) location.hash = 'sehir/tipi'
      },1200)
      return () => window.clearTimeout(finish)
    }
    const timer = window.setTimeout(() => refresh(data.level + 1), 2500)
    return () => window.clearTimeout(timer)
  }, [playing, busy, data])

  const loaded = Boolean(data && network)
  useEffect(() => {
    if (!loaded || exploring) return
    if (selected) {
      document.querySelector('.snow aside')?.scrollTo(0, 0)
      if (window.innerWidth <= 850) document.querySelector('.snow aside')?.scrollIntoView()
      return
    }
    if (!example) return
    const target = document.querySelector<HTMLElement>('.snow aside .back, .snow aside .tabs')
    target?.scrollIntoView({block: 'start'})
  }, [loaded, example, selected, exploring])

  function chooseLevel(level: number) {
    setPlaying(false)
    void refresh(level)
  }

  if (!data || !network) return <p role="status">{message || 'Yol ağı yükleniyor…'}</p>
  const places: Places = Object.fromEntries(data.settlements.map(p => [p.id, p]))
  const road = data.roads.find(r => r.id === selected)
  const place = places[selected] ?? data.settlements.find(p => p.ad === selected)
  const closed = data.roads.filter(r => r.scenario === 'kapali').map(r => r.id)
  const risky = data.roads.filter(r => r.scenario === 'riskli').map(r => r.id)
  const missing = data.isolated.map(id => places[id].ad)
  const level = data.level
  const villages = network.villages!.length
  const ranking = exploring ? impactRanking(data) : []
  const effect = ranking.find(r => r.road.id === selected) ?? ranking.find(r => !r.reopening) ?? ranking[0]
  const affected = effect ? [...effect.access, ...effect.detours, ...effect.rerouted] : []
  const routeIds = affected.flatMap(c => (preview ? c.after : c.before)?.via ?? [])
  const trial = preview && effect
  const trialClosed = trial ? trial.reopening ? closed.filter(id => id !== trial.road.id) : [...closed, trial.road.id] : closed
  function chooseImpact(id: string) {
    select(id)
    setPreview(true)
    document.querySelector('.snow aside')?.scrollTo(0, 0)
  }
  function toggleImpact(id = '') {
    setPlaying(false)
    if (!exploring) setOrigin(selected)
    setExploring(!exploring)
    chooseImpact(id)
  }

  return <main className="snow">
    <RoadMap network={network} closed={trialClosed} risky={risky}
      missing={trial ? trial.isolated.map(c => c.village.ad) : missing}
      affected={affected.map(c => c.village.ad)} routeIds={routeIds}
      selected={effect?.road.id ?? selected} onRoad={exploring ? chooseImpact : select}
      onPlace={exploring ? name => toggleImpact(name) : select}>
      {effect && <div className="impact-banner">{effect.road.id} · {preview
        ? (effect.reopening ? 'Açılma denemesi' : 'Kapanma denemesi') : 'Önceki durum'} · Sarı halka etkilenen köy{routeIds.length > 0 && <div>Mavi hat · Hastane rotası</div>}</div>}
      <section className="player">
        <div>
          <button aria-label={playing ? 'Duraklat' : 'Simülasyonu başlat'} disabled={busy}
            onClick={() => {
              if (!playing && level === 3) void refresh(0)
              setPlaying(!playing)
            }}>
            {playing ? <Pause size={18}/> : <Play size={18} fill="currentColor"/>}
          </button>
          <div><strong>{level ? 'Kar senaryosu · ' + levels[level] : 'Kayıtlı yol durumları'}</strong>
            <small>{playing ? 'Şiddet kademeli artıyor' : 'Oynat ile kar şiddetini artırın'}</small>
          </div>
          <button aria-label="Senaryoyu sıfırla" disabled={busy} onClick={() => chooseLevel(0)}><RotateCcw size={16}/></button>
        </div>
        <div>
          <button aria-label="Şiddeti azalt" disabled={busy || !level} onClick={() => chooseLevel(level - 1)}><Minus size={16}/></button>
          <input type="range" aria-label="Kar şiddeti" aria-valuetext={levels[level]} min="0" max="3" value={level}
            disabled={busy} onChange={e => chooseLevel(Number(e.target.value))}/>
          <button aria-label="Şiddeti artır" disabled={busy || level === 3} onClick={() => chooseLevel(level + 1)}><Plus size={16}/></button>
          <strong>{level} / 3</strong>
        </div>
      </section>
    </RoadMap>
    <aside>
      <div className="panel-caption">{level ? 'Kar denemesi · Kayıtlar değişmez' : 'Yol kayıtları ve kar senaryoları'}</div>
      <div className="levels">
        {levels.map((label, i) => <button key={label} disabled={busy} aria-pressed={i === data.level}
          onClick={() => chooseLevel(i)}>{label}</button>)}
      </div>
      {level===3 && data.new_closures>0 && <button className="start-work" onClick={()=>location.hash='sehir/tipi'}>
        <CloudSnow size={18}/>Kapanış ve küremeyi 3D izle</button>}
      {effect ? <ImpactPanel rows={ranking} active={effect} places={places} select={chooseImpact}
        preview={preview} setPreview={setPreview} close={() => toggleImpact(origin)}/> : <>
      {!selected && <>
      <div className="heading"><h1><CloudSnow size={19}/>Hastane erişimi</h1><small>{villages - missing.length} / {villages} köy</small></div>
      <section className={'result' + (missing.length ? ' alert' : '')} aria-live="polite">
        <div className="bar"><div style={{width: (1 - missing.length / villages) * 100 + '%'}}/></div>
        <div className="metrics">
          <div>Kapalı yol<b>{closed.length}</b></div>
          <div>İzole köy<b>{missing.length}</b></div>
          <div>Etkilenen kişi<b>{data.population.toLocaleString('tr-TR')}</b></div>
        </div>
        {data.level > 0 && <div>{data.new_closures} yeni kapanma · {data.newly_isolated.length} yeni izole köy ({data.new_population.toLocaleString('tr-TR')} kişi)</div>}
        {missing.length ? <details><summary>Hastane bağlantısı kesilen köyler</summary>{missing.join(', ')}</details>
          : 'Tüm köyler bir hastaneye bağlı.'}
      </section>
      </>}
      {selected && <h1>{road ? 'Yol bilgileri' : 'Yerleşim bilgileri'}</h1>}
      {!place && <button className="impact-start" onClick={() => toggleImpact(road?.id)}>
        <Route size={17}/>{road ? road.id + ' için etkiyi gör' : 'Hangi yol kapanırsa ne olur?'}
      </button>}
      {level > 0 && <details className="help">
        <summary>Kar senaryosu nasıl hesaplanıyor?</summary>
        <p>Hafif kar 1, yoğun kar 2, tipi 3 puan.
          En yüksek rakım 2.000 m ve üzeriyse 1, yol asfaltsızsa 1 puan eklenir.
          3 puanda riskli, 4 ve üzerinde kapalı sayılır. Riskli yollar geçilebilir kabul edilir.
          Senaryo kayıtlı yol durumlarını değiştirmez.</p>
      </details>}
      {message && <p role="status">{message}</p>}
      {selected && <>
        <button className="back" onClick={() => { select(''); setParent(''); setMessage('') }}><ChevronLeft size={16}/> Listeye dön</button>
        {road && <RoadDetails key={road.id} road={road} level={data.level} places={places} busy={busy} save={form => refresh(0, form)} />}
        {place && <article>
          <h2>{place.ad}</h2>
          <p>{place.ilce} · {place.rakim_m} m · {place.hastane ? 'Hastane' : place.nufus + ' kişi'}</p>
          <strong>Komşular ve bağlantılar</strong>
          {data.roads.filter(r => r.baslangic === place.id || r.bitis === place.id).map(r =>
            <button className="road" key={r.id} onClick={() => { setParent(selected); select(r.id) }}>
              {r.id} · {places[r.baslangic === place.id ? r.bitis : r.baslangic].ad}
              <em className={r.scenario}>{states[r.scenario]}</em>
            </button>)}
        </article>}
      </>}
      </>}
      <div hidden={Boolean(selected || effect)}>
        <div className="tabs">
          {['Yollar', 'Yerleşimler', 'Geçmiş'].map((label, i) => {
            const Icon = [Route, MapPin, History][i]
            return <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}><Icon size={15}/>{label}</button>
          })}
        </div>
        {tab !== 'Geçmiş' && <p className="hint">{tab === 'Yerleşimler' ? 'Komşuları ve yolları görmek için bir yer seçin.' :
          level || watching ? 'Durumu incelemek için bir yol seçin.' : 'Durumunu güncellemek için bir yol seçin.'}</p>}
        {tab === 'Yollar' && <RoadList roads={data.roads} places={places} select={select} />}
        {tab === 'Yerleşimler' && <PlacesList items={data.settlements} select={select} />}
        {tab === 'Geçmiş' && (!data.history.length ? <p>Henüz manuel değişiklik yok.</p> :
          data.history.map((h, i) => <article key={i}>
            <b>{h.road_id} · {states[h.previous]} → {states[h.current]}</b>
            <small>{h.actor} · {new Date(h.timestamp).toLocaleString('tr-TR')}</small>
            <p>{h.reason}</p>
          </article>))}
      </div>
    </aside>
  </main>
}
