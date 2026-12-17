import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { Marker, type Map } from 'maplibre-gl'
import records from '../../shared/data/real/field-records.json'

export function FieldRecords({ month, map }: { month: number, map?: Map }) {
  const [all, setAll] = useState(false)
  const marker = useRef<Marker | null>(null)
  const rows = all ? records : records.filter(event => event.months.includes(month))

  useEffect(() => () => { marker.current?.remove() }, [map, month, all])

  function locate([lng, lat]: number[]) {
    if (!map) return
    marker.current?.remove()
    marker.current = new Marker({ color: '#ffad50' }).setLngLat([lng, lat]).addTo(map)
    map.flyTo({ center: [lng, lat], zoom: 11, duration: 800 })
    if (map.getContainer().clientWidth <= 850) map.getContainer().scrollIntoView({ block: 'center' })
  }

  return <details className="field-notes">
    <summary>Saha haberleri · {rows.length} kayıt</summary>
    <p className="help">2021–2026 araştırmasındaki yayın ayına göre listelenir. İşaretler yaklaşık konumlardır. Kar örtüsü hesabına katılmaz.</p>
    <button className="back" onClick={() => setAll(!all)}>{all ? 'Seçili aya dön' : '30 kaydın tümünü göster'}</button>
    {rows.map(event => <article key={event.id}>
      <b>{event.name}</b><small>{event.date} · {event.id}</small>
      <p>{event.work}. {event.context}.</p>
      {event.point && <small>{event.ref} · {event.note}</small>}
      <div className="heading">
        {event.point && <button disabled={!map} onClick={() => locate(event.point!)}><MapPin size={15}/>Haritada göster</button>}
        <a href={event.source} target="_blank" rel="noreferrer">Haberi aç ↗</a>
      </div>
    </article>)}
  </details>
}
