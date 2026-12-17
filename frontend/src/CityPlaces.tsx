import { useEffect, useRef, useState } from 'react'
import { Bus, Castle, Cross, Fuel, GraduationCap, Landmark, MapPin, Pill, Search, X } from 'lucide-react'
import type { Map as View } from 'maplibre-gl'
import sites from '../../shared/data/real/city/places.json'

export type Site = typeof sites[number]
type Pick = { onPick: (site: Site) => void }
export const siteByBuilding = new Map(sites.flatMap(site => site.buildings.map(id => [id, site] as const)))
export const university = sites.find(site => site.osm === 'way/363301153')!
const hospital = sites.find(site => site.osm === 'way/363686453')!
const icons = new Map([
  ['Hastane', Cross], ['Diş sağlığı', Cross], ['Eczane', Pill], ['Eğitim', GraduationCap],
  ['Kamu', Landmark], ['Kültür', Castle], ['Akaryakıt', Fuel], ['Ulaşım', Bus],
])

function placeIcon(site: Site) {
  const Icon = icons.get(site.group) ?? MapPin
  return <Icon size={16} aria-hidden="true"/>
}

function simplify(input: string) {
  return input.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i')
}

export function SitePicker({ onPick }: Pick) {
  const [term, setTerm] = useState('')
  const filtered = sites.filter(site => simplify(site.name + ' ' + site.group).includes(simplify(term.trim())))
  function pick(site: Site) {
    onPick(site)
    setTerm('')
  }
  return <>
    <div className="site-search">
      <Search size={16}/>
      <input type="search" aria-label="Yer veya tür ara" placeholder="Hastane, okul, eczane ara…"
        value={term} onChange={e => setTerm(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && filtered.length) pick(filtered[0])
          if (e.key === 'Escape') setTerm('')
        }}/>
      <small>{filtered.length} yer</small>
    </div>
    {term ? <div className="site-results">
      {filtered.map(site => <button key={site.osm} onClick={() => pick(site)}>{placeIcon(site)}{site.name}</button>)}
      {!filtered.length && <p>Bu adla kayıt bulunamadı.</p>}
      <button onClick={() => setTerm('')}><X size={14}/>Aramayı kapat</button>
    </div> : <div className="city-places quick">
      {sites.filter(site => site.group === 'Hastane').map(site =>
        <button key={site.osm} onClick={() => pick(site)}><Cross size={15}/>{site.name.replace(' Devlet', '')}</button>)}
    </div>}
  </>
}

// Yakın yerlerin etiketleri üst üste gelmesin. Seçim ve hastaneler öncelikli.
export function SiteLabels({ map, active, onPick }: Pick & { map: View, active?: Site }) {
  const root = useRef<HTMLDivElement>(null)
  const ordered = active ? [active, ...sites.filter(site => site !== active)] : sites
  useEffect(() => {
    const elements = Array.from(root.current!.querySelectorAll('button'))
    function position() {
      const { clientWidth: w, clientHeight: h } = map.getContainer()
      const boxes: number[][] = []
      const zoom = map.getZoom()
      elements.forEach((button, i) => {
        const site = ordered[i]
        const [lng, lat] = site.point
        const minimum = site.group === 'Hastane' ? 9 : site === university ? 12 : site.url ? 15 : 16
        const point = map.project([lng, lat])
        const x = Math.round(point.x), y = Math.round(point.y)
        const shown = (site === active || zoom >= minimum) && x > 72 && y > 72 && x < w - 74 && y < h - 30
          && boxes.length < 8 && !boxes.some(([a,b]) => Math.abs(a-x) < 188 && Math.abs(b-y) < 55)
        button.hidden = !shown
        if (shown) {
          boxes.push([x,y])
          button.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -100%)'
        }
      })
    }
    position()
    map.on('render', position)
    return () => { map.off('render', position) }
  }, [map, ordered, active])
  return <div className="city-labels" ref={root}>
    {ordered.map(site => <button key={site.osm} title={site.name} aria-pressed={site === active}
      data-type={site.group} onClick={() => onPick(site)} hidden>
      {placeIcon(site)}<span>{site === university ? 'BEÜ · Rahva' : site.name}</span>
    </button>)}
  </div>
}

// HACKATHON26'daki hastane kısayolu, Bitlis yerleşke merkezine göre konumlanır.
export function HospitalInset({ onPick }: Pick) {
  const [failed, setFailed] = useState(false)
  const [lng, lat] = hospital.point
  const x = (lng + 180) / 360 * 65536
  const y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) * 32768
  return <button className="hospital-inset" onClick={() => onPick(hospital)} title="Bitlis Devlet Hastanesi’ne git">
    {!failed && <img src={'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/16/' +
      Math.floor(y) + '/' + Math.floor(x)} alt="" onError={() => setFailed(true)}/>}
    <Cross size={24} style={{ left: (x % 1) * 100 + '%', top: (y % 1) * 100 + '%' }}/>
    <span>{hospital.name}</span>
  </button>
}
