import { useState, type ReactNode } from 'react'
import archive from '../../shared/data/real/snow-model.json'
import network from '../../shared/data/real/bitlis.json'
import { RoadMap } from './RoadMap'
import './model.css'

const { model, series } = archive
const points = Object.fromEntries(Object.entries(network.points).map(([name, [lon, lat]]) =>
  [name, [lon, lat] as [number, number]] as const))
const map = { points, roads: [] }
const names = Object.keys(series) as (keyof typeof series)[]
const number = (x: number, digits = 1) => x.toLocaleString('tr-TR', { maximumFractionDigits: digits })
const pct = (x: number) => x < .0005 ? '<%0,1' : x > .9995 ? '>%99,9' : '%' + number(100 * x)
const start = Date.UTC(2025, 0, 1)
const step = 6 * 3600000
const dateAt = (index: number) => new Date(start + index * step).toISOString().slice(0, 10)
const end = series.Bitlis.length - 1

// Son sütun izleyen altı saatin toplamıdır. Tahminde yalnız ilk beş alan kullanılır.
function estimate(row: number[]) {
  const z = model.weights.reduce((sum, w, i) =>
    sum + w * (row[i] - model.mean[i]) / model.scale[i], model.intercept)
  return 1 / (1 + Math.exp(-z))
}

export default function SnowModel({ tabs }: { tabs: ReactNode }) {
  const [index, setIndex] = useState(176) // 14 Şubat, karlı bir arşiv örneği
  const [choice, choose] = useState('Bitlis')
  const [reveal, setReveal] = useState(false)
  const rows = names.map(name => {
    const row = series[name][index]
    return { name, row, probability: estimate(row), actual: row[5] }
  }).sort((a,b) => b.probability - a.probability)
  const active = rows.find(r => r.name === choice)!
  const labels = Object.fromEntries(rows.map(r => [r.name, reveal ? number(r.actual,2) + ' cm' : pct(r.probability)]))
  function change(next: number) {
    if (Number.isInteger(next) && next >= 0 && next <= end) setIndex(next)
  }
  const hour = (index % 4) * 6
  const time = (h: number) => String(h).padStart(2, '0') + ':00'
  return <main className="snow-model">
    <RoadMap network={map} closed={[]} missing={[]} labels={labels} selected={choice} onPlace={choose}>
      <div className="legend">
        <strong>{reveal ? 'ERA5 · Yeni kar' : 'En az 1 cm yeni kar olasılığı'}</strong>
        <div>{dateAt(index)} · {time(hour)} – {time(hour+6)}</div>
      </div>
    </RoadMap>
    <aside>
      {tabs}
      <div className="heading"><h1>6 saatlik kar modeli</h1><small>2025 testi</small></div>
      <p className="help">Karlı bir örnekle başlıyoruz. Tarihi değiştirebilirsin. Model, sonraki 6 saatte en az 1 cm yeni kar yağma olasılığını hesaplar. Bu bir arşiv deneyi. Yol kapanışı tahmini içermez.</p>
      <div className="period">
        <input aria-label="Arşiv tarihi" type="date" min="2025-01-01" max={dateAt(end)} value={dateAt(index)}
          onChange={e => change(Math.min(end, (e.target.valueAsNumber - start) / step + index % 4))}/>
        <select aria-label="Başlangıç saati" value={hour} onChange={e => change(index - index%4 + Number(e.target.value)/6)}>
          {[0,6,12,18].map(h => <option key={h} disabled={index-index%4+h/6 > end} value={h}>{time(h)}</option>)}
        </select>
      </div>
      <div className="levels">
        <button aria-pressed={!reveal} onClick={()=>setReveal(false)}>Model tahmini</button>
        <button aria-pressed={reveal} onClick={()=>setReveal(true)}>ERA5 sonucu</button>
      </div>
      <div className="sample" aria-live="polite">
        <div className="heading"><b>{choice}</b><strong>{pct(active.probability)}</strong></div>
        <small>Önceki 6 saat · {number(active.row[0],2)} cm yeni kar</small>
        <small>{number(active.row[1])} °C · {number(active.row[2])} km/sa rüzgâr · %{active.row[3]} nem</small>
        <small>6 saatte basınç değişimi · {number(active.row[4])} hPa</small>
        {reveal && <p>Sonraki 6 saatte {number(active.actual,2)} cm · {active.actual >= 1 ? 'Eşik aşıldı veya karşılandı' : 'Eşiğin altında'}</p>}
      </div>
      <div className="heading"><h2>İlçe merkezleri</h2><small>{reveal ? 'Yeni kar' : 'Olasılık'}</small></div>
      {rows.map(r => <button key={r.name} className="road" aria-pressed={choice===r.name} onClick={()=>choose(r.name)}>
        <span>{r.name}</span><i><span style={{width: Math.min(100, (reveal ? r.actual/5 : r.probability)*100)+'%'}}/></i>
        <b>{labels[r.name]}</b>
      </button>)}
      <details>
        <summary>Modeli nasıl sınadık?</summary>
        <p>2023–2024 verileriyle eğitilen lojistik regresyon, 2025’te {number(model.test)} örnekte sınandı. {number(model.positives)} örnekte eşik karşılandı.</p>
        <p>Brier hatası {number(model.brier,4)}. Eğitim sıklığını her zaman söyleyen modelde {number(model.baselineBrier,4)}. Düşük değer daha iyi.</p>
        <p>Yeni kar çubuklarının üst sınırı 5 cm. Sayılar tam aralığı gösterir.</p>
      </details>
      <footer><a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo · ERA5</a> yeniden analizleri yaklaşık 25 km çözünürlüktedir. Bazı merkezler aynı hücrededir. Saha ölçümü veya canlı uyarı değildir.</footer>
    </aside>
  </main>
}
