import { useEffect, useState } from 'react'
import { RotateCcw, Route } from 'lucide-react'
import { loadNetwork, simulate, type Network } from './api'
import { RoadMap } from './RoadMap'

export default function DistrictDemo() {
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
  const watching = new URLSearchParams(location.search).has('izle')

  return <main>
      <RoadMap network={network} closed={closed} missing={missing} />
      <aside>
        <div className="heading">
          <h1>İlçelere ulaşım</h1>
          <button disabled={busy || !closed.length} onClick={() => update([])}>
            <RotateCcw size={15}/> Sıfırla
          </button>
        </div>
        <p>{watching ? 'Salt okunur görünüm · İlçe bağlantıları' :
          'Yolu kapatmak için seçin. Tekrar seçerek açın.'}</p>
        <section className={'result' + (missing.length ? ' alert' : '')} aria-live="polite">
          <div className="metrics">
            <div>Merkezden erişilen ilçe<b>{districts - missing.length} / {districts}</b></div>
            <div>Kapalı güzergâh<b>{closed.length} / {network.roads.length}</b></div>
          </div>
          {missing.length ? 'Ulaşılamayan ilçeler · ' + missing.join(', ') : 'Tüm ilçelere erişim var.'}
        </section>
        {error && <p role="alert">{error}</p>}
        <h2><Route size={18} />{watching ? 'Yollar' : 'Yol aç veya kapat'}</h2>
        {network.roads.map(road => {
          const blocked = closed.includes(road.id)
          const next = blocked ? closed.filter(id => id !== road.id) : [...closed, road.id]
          return <button className="road" key={road.id} disabled={busy || watching}
            aria-pressed={blocked} onClick={() => update(next)}>
            <span>{road.start} – {road.end}<small className="row-note">{road.km.toLocaleString('tr-TR')} km</small></span>
            <em>{blocked ? 'Kapalı' : 'Açık'}</em>
          </button>
        })}
        <footer>Bu deneme yol kayıtlarını değiştirmez.</footer>
      </aside>
    </main>
}
