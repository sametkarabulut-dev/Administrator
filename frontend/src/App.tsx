import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FlaskConical, MountainSnow, RotateCcw, Route } from 'lucide-react'
import { loadNetwork, simulate, type Network } from './api'
import { RoadMap } from './RoadMap'
import './style.css'

function App() {
  const [network, setNetwork] = useState<Network>()
  const [closed, setClosed] = useState<string[]>([])
  const [missing, setMissing] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    loadNetwork().then(setNetwork).catch(() => setError('Yol ağı yüklenemedi. Sunucuyu kontrol edin.'))
  }, [])

  async function update(next: string[]) {
    setBusy(true)
    setError('')
    try {
      setMissing(await simulate(next))
      setClosed(next)
    } catch {
      setError('Hesaplama yapılamadı. Önceki durum korundu.')
    } finally {
      setBusy(false)
    }
  }

  if (!network) return <p role="status">{error || 'Yol ağı yükleniyor…'}</p>
  const districts = Object.keys(network.points).length - 1

  return <>
    <header>
      <MountainSnow size={34} color="#62e6cf" />
      <strong>Bitlis</strong><span>Kış ulaşımı</span>
      <small><FlaskConical size={16} />Simülasyon</small>
    </header>
    <main>
      <RoadMap network={network} closed={closed} missing={missing} />
      <aside>
        <div className="heading">
          <h1>Yol senaryosu</h1>
          <button disabled={busy || !closed.length} onClick={() => update([])}>
            <RotateCcw size={15}/> Sıfırla
          </button>
        </div>
        <p>Bir güzergâhı kapatıp Bitlis merkezden hangi ilçelere ulaşılabildiğini incele.</p>
        <section className={'result' + (missing.length ? ' alert' : '')} aria-live="polite">
          <div className="metrics">
            <div>Erişilen ilçe<b>{districts - missing.length} / {districts}</b></div>
            <div>Kapalı güzergâh<b>{closed.length} / {network.roads.length}</b></div>
          </div>
          {missing.length ? 'Bu ağda rota bulunamadı · ' + missing.join(', ') : 'Tüm ilçelere erişim var.'}
        </section>
        {error && <p role="alert">{error}</p>}
        <h2><Route size={18} />Güzergâhlar</h2>
        {network.roads.map(road => {
          const blocked = closed.includes(road.id)
          const next = blocked ? closed.filter(id => id !== road.id) : [...closed, road.id]
          return <button className="road" key={road.id} disabled={busy}
            aria-pressed={blocked} onClick={() => update(next)}>
            <span>{road.start} – {road.end}</span>
            <small>{road.km.toLocaleString('tr-TR')} km</small>
            <em>{blocked ? 'Kapalı' : 'Açık'}</em>
          </button>
        })}
        <footer>Örnek ağ · Seçili güzergâhlar bağımsız kabul edilir. Kapanmalar varsayımsaldır. Canlı yol durumu gösterilmez.</footer>
      </aside>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
