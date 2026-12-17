import { ChevronLeft, Route } from 'lucide-react'
import { people, type Impact } from './impact'
import { states, type Place } from './snow'

type Props = {
  rows: Impact[], active: Impact, places: Record<string, Place>
  select: (id: string) => void, close: () => void
  preview: boolean, setPreview: (next: boolean) => void
}
const fmt = (n: number) => n.toLocaleString('tr-TR')

export function ImpactPanel({ rows, active, places, select, close, preview, setPreview }: Props) {
  const { road, reopening, access, detours, rerouted, isolated } = active
  const action = reopening ? 'açılırsa' : 'kapanırsa'
  function name(r: Impact['road']) {
    return places[r.baslangic].ad + ' – ' + places[r.bitis].ad
  }
  function route(path: Impact['access'][number]['before']) {
    if (!path) return 'Hastaneye rota yok'
    const risk = path.via.some(id => rows.some(x => x.road.id === id && x.road.scenario === 'riskli'))
    return fmt(path.km) + ' km · ' + places[path.hospital].ad + ' · ' + path.via.join(' → ') + (risk ? ' · Riskli yol' : '')
  }
  return <section className="impact">
    <div className="heading">
      <h1><Route size={18}/>Yol etkisi</h1>
      <button onClick={close}><ChevronLeft size={15}/>Kayıtlara dön</button>
    </div>
    <p className="help">Haritadan veya listeden bir yol seç. Her deneme seçili kar düzeyinden başlar. Kayıtlar değişmez.</p>
    <div className="impact-card" aria-live="polite">
      <div className="heading"><b>{road.id} {action}</b><em className={road.scenario}>{states[road.scenario]}</em></div>
      <small>{name(road)}</small>
      <div className="metrics">
        <div>{reopening ? 'Erişimi geri gelen' : 'Yeni izole'}<b>{fmt(active.population)} kişi</b></div>
        <div>{reopening ? 'Yolu kısalan' : 'Yolu uzayan'}<b>{fmt(active.delayed)} kişi</b></div>
      </div>
      {[...access, ...detours, ...rerouted].map(c => <div className="route-change" key={c.village.id}>
        <b>{c.village.ad} · {fmt(c.village.nufus!)} kişi</b>
        <small>Önce · {route(c.before)}</small>
        <small>Sonra · {route(c.after)}</small>
        {c.before && c.after && <strong>{c.before.km === c.after.km ? 'Eşit uzunlukta başka rota' :
          fmt(Math.abs(c.after.km - c.before.km)) + (reopening ? ' km daha kısa' : ' km ek yol')}</strong>}
      </div>)}
      {!access.length && !detours.length && !rerouted.length && <p>En kısa hastane rotaları değişmiyor.</p>}
      <div className="levels">
        <button aria-pressed={!preview} onClick={() => setPreview(false)}>Önce</button>
        <button aria-pressed={preview} onClick={() => setPreview(true)}>Sonra</button>
      </div>
      <details>
        <summary>Son durumda izole · {isolated.length} köy · {fmt(people(isolated))} kişi</summary>
        <small>{isolated.map(c => c.village.ad).join(', ') || 'Tüm köyler bir hastaneye bağlı.'}</small>
      </details>
    </div>
    <p className="help">En kısa mesafe esas alınır. Riskli yollar geçilebilir. Kapanma olasılığı hesaplanmaz.</p>
    <div className="levels">
      {[false,true].map(open => <button key={String(open)} aria-pressed={open === reopening}
        disabled={!rows.some(r => r.reopening === open)}
        onClick={() => select(rows.find(r => r.reopening === open)!.road.id)}>
        {open ? 'Açılırsa' : 'Kapanırsa'}
      </button>)}
    </div>
    <small>{reopening ? 'Yeniden erişen' : 'Erişimini kaybeden'} nüfusa göre sıralı</small>
    {rows.filter(r => r.reopening === reopening).map(r =>
      <button key={r.road.id} className="road" aria-pressed={road.id === r.road.id} onClick={() => select(r.road.id)}>
        <span>{r.road.id} · {name(r.road)}<small>{states[r.road.scenario]} · {r.access.length} köy
          {r.delayed > 0 && ' · ' + fmt(r.delayed) + ' kişinin yolu ' + (reopening ? 'kısalır' : 'uzar')}
          {r.alternate > 0 && ' · ' + fmt(r.alternate) + ' kişi eşit rotaya geçer'}</small></span>
        <b>{fmt(r.population)} kişi</b>
      </button>)}
  </section>
}
