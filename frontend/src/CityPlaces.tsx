import { useEffect, useState } from 'react'
import { Bus, Castle, Cross, Fuel, GraduationCap, Landmark, MapPin, Pill, Search, X } from 'lucide-react'
import type { Map as View } from 'maplibre-gl'
import city from '../../shared/data/real/city/places.json'
import locations from '../../shared/data/real/province/locations.json'

export type Site = {
  osm: string, name: string, group: string, district?: string, point: number[],
  buildings: number[], url?: string, outline?: number[][]
}
type Pick = { onPick: (site: Site) => void }
const groups: Record<string, string> = {
  center: 'İlçe merkezi', village: 'Köy', hamlet: 'Mezra', suburb: 'Mahalle',
  neighbourhood: 'Mahalle', isolated_dwelling: 'Kırsal yerleşim', hospital: 'Hastane',
}
const byOsm = new Map<string, Site>(city.map(site => [site.osm, site]))
for (const { kind, ...place } of locations) {
  // Ortak hastanelerde ilçe adı ile mevcut bina ve kurum bağlantılarını birlikte koru.
  byOsm.set(place.osm, { ...place, group: groups[kind], buildings: [], ...byOsm.get(place.osm) })
}
export const university = byOsm.get('way/363301153')!
const hospital = byOsm.get('way/363686453')!
const shortcuts = [hospital, byOsm.get('way/364634026')!]
const levels: Record<string, number> = {
  'İlçe merkezi': 0, Hastane: 10.5, Köy: 12, Mezra: 13, Mahalle: 13, 'Kırsal yerleşim': 14,
}
function minZoom(site: Site) {
  return levels[site.group] ?? (site === university ? 12 : site.url ? 15 : 16)
}
const sites = [...byOsm.values()].sort((a, b) => minZoom(a) - minZoom(b))
export const centers: Site[] = sites.filter(site => site.group === 'İlçe merkezi')
export const siteByBuilding = new Map(sites.flatMap(site => site.buildings.map(id => [id, site] as const)))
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

const types = new Set(['koy', 'mezra', 'mahalle', 'hastane'])
const names = new Map<string, number>()
const search = sites.map(site => {
  const text = simplify([site.name, site.group, site.district].join(' '))
  names.set(text, (names.get(text) ?? 0) + 1)
  return { site, text, group: simplify(site.group) }
})

export function SitePicker({ onPick }: Pick) {
  const [term, setTerm] = useState('')
  const words = simplify(term.trim()).split(/\s+/)
  const filtered = search.filter(({ text, group }) =>
    words.every(word => types.has(word) ? group === word : text.includes(word)))
  function pick(site: Site) {
    onPick(site)
    setTerm('')
  }
  return <>
    <div className="site-search">
      <Search size={16}/>
      <input type="search" aria-label="Yer, ilçe veya tür ara" placeholder="İlçe, köy veya hastane adı yazın"
        value={term} onChange={e => setTerm(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && term.trim() && filtered.length) pick(filtered[0].site)
          if (e.key === 'Escape') setTerm('')
        }}/>
      {term.trim() && <small>{filtered.length} sonuç</small>}
    </div>
    {term.trim() ? <div className="site-results">
      {filtered.map(({ site, text }) => <button key={site.osm} onClick={() => pick(site)}>
        {placeIcon(site)}<span>{site.name}{site.district && <><br/><small>
          {site.group} · {site.district}
          {names.get(text)! > 1 && ' · ' + site.point[1].toFixed(3) + '° K, ' + site.point[0].toFixed(3) + '° D'}
        </small></>}</span>
      </button>)}
      {!filtered.length && <p>Bu adla kayıt bulunamadı.</p>}
      <button onClick={() => setTerm('')}><X size={14}/>Aramayı kapat</button>
    </div> : <div className="city-places quick">
      {shortcuts.map(site =>
        <button key={site.osm} onClick={() => pick(site)}><Cross size={15}/>{site.name.replace(' Devlet', '')}</button>)}
    </div>}
  </>
}

type Label = { site: Site, x: number, y: number }

// Önce yakınlaştırma ve görünür sınırları kontrol et. En fazla sekiz düğme çiz.
export const lakeCenter: [number, number] = [42.63, 38.56]

export function SiteLabels({ map, active, onPick }: Pick & { map: View, active?: Site }) {
  const [labels, setLabels] = useState<Label[]>([])
  useEffect(() => {
    const ordered = active ? [active, ...sites.filter(site => site.osm !== active.osm)] : sites
    function position() {
      const { clientWidth: w, clientHeight: h } = map.getContainer()
      const bounds = map.getBounds()
      const zoom = map.getZoom()
      const next: Label[] = []
      for (const site of zoom < levels.Hastane ? centers : ordered) {
        if (site !== active && zoom < minZoom(site)) break
        const [lng, lat] = site.point
        if (!bounds.contains([lng, lat])) continue
        const point = map.project([lng, lat])
        const x = Math.round(point.x), y = Math.round(point.y)
        if (x < 50 || y < 68 || x > w - 50 || y > h - 22) continue
        const gap = site.group === 'İlçe merkezi' ? 78 : 188
        if (next.some(p => Math.abs(p.x - x) < gap && Math.abs(p.y - y) < 40)) continue
        next.push({ site, x, y })
        if (next.length === 8) break
      }
      setLabels(next)
    }
    position()
    map.on('move', position)
    map.on('resize', position)
    map.on('idle', position)
    return () => {
      map.off('move', position)
      map.off('resize', position)
      map.off('idle', position)
    }
  }, [map, active])
  const lake = map.getZoom() < 13 && map.getBounds().contains(lakeCenter) ? map.project(lakeCenter) : null
  return <div className="city-labels">
    {lake && <span className="lake-sign" aria-hidden="true" style={{
      left: lake.x, top: lake.y,
      fontSize: Math.min(48, map.getContainer().clientWidth / 12, 13 * 2 ** (map.getZoom() - 7.5))
    }}>CODENIGHT</span>}
    {labels.map(({ site, x, y }) => <button key={site.osm} title={site.name} aria-pressed={site === active}
      data-type={site.group} onClick={() => onPick(site)}
      style={{ transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%, -100%)' }}>
      {site.group !== 'İlçe merkezi' && placeIcon(site)}<span>{site === university ? 'BEÜ · Rahva' : site.name}</span>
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
