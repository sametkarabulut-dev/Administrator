import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Building2, ClipboardList, Menu, Satellite, ShieldPlus, Snowflake, Route, Waypoints, X } from 'lucide-react'
import { DistrictDemo } from './DistrictDemo'
import { SnowPanel } from './SnowPanel'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './style.css'
import './snow.css'

const Jury = lazy(() => import('./Jury'))
const RoutePanel = lazy(() => import('./RoutePanel'))
const CityMap = lazy(() => import('./CityMap'))
const SatelliteRoads = lazy(() => import('./SatelliteRoads'))
const SnowModel = lazy(() => import('./SnowModel'))
const MonthlySnow = lazy(() => import('./MonthlySnow'))

function page() {
  const id = location.hash.slice(1)
  return ['juri', 'modul2', 'modul1', 'ilce', 'uydu', 'aylar', 'model', 'sehir'].includes(id.split('/')[0]) ? id : 'juri'
}

function App() {
  const [path, setScreen] = useState(page)
  const [screen, example] = path.split('/')
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    function navigate() { setHidden(false); setScreen(page()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  if (screen === 'juri') return <Suspense fallback={<p>Sunum yükleniyor…</p>}><Jury/></Suspense>
  const archive = screen === 'uydu' || screen === 'aylar' || screen === 'model'
  const tabs = <div className="levels">
    <button aria-pressed={screen === 'uydu'} onClick={() => location.hash = 'uydu'}>Yol görüntüsü</button>
    <button aria-pressed={screen === 'aylar'} onClick={() => location.hash = 'aylar'}>Aylara göre</button>
    <button aria-pressed={screen === 'model'} onClick={() => location.hash = 'model'}>6 saatlik model</button>
  </div>
  return <div className={hidden ? 'workspace collapsed' : 'workspace'}>
    <header>
      <ShieldPlus size={31} color="#65caff" />
      <strong>Kış Kalkanı</strong><span>{screen === 'modul1' ? 'Modül 1' : screen === 'modul2' ? 'Modül 2' : 'Bitlis'}</span>
      <button aria-label={hidden ? 'Paneli aç' : 'Paneli kapat'} onClick={() => setHidden(!hidden)}>
        {hidden ? <Menu size={19}/> : <X size={18}/>}
      </button>
    </header>
    <nav>
      <button className="jury-back" onClick={() => location.hash = 'juri'}><ClipboardList size={17}/>Sunum</button>
      <button aria-pressed={screen === 'sehir'} onClick={() => location.hash = 'sehir'}><Building2 size={17}/>3D Bitlis</button>
      <button aria-pressed={archive} onClick={() => location.hash = 'uydu'}><Satellite size={17}/>Kar arşivi</button>
      <button aria-pressed={screen === 'ilce'} onClick={() => location.hash = 'ilce'}><Waypoints size={17}/>İlçe ağı</button>
      <button aria-pressed={screen === 'modul1'} onClick={() => location.hash = 'modul1'}><Snowflake size={17}/>Modül 1</button>
      <button aria-pressed={screen === 'modul2'} onClick={() => location.hash = 'modul2'}><Route size={17}/>Modül 2</button>
    </nav>
    <Suspense fallback={<p>Harita yükleniyor…</p>}>
      {screen === 'sehir' && <CityMap/>}
      {screen === 'uydu' && <SatelliteRoads tabs={tabs}/>}
      {screen === 'aylar' && <MonthlySnow tabs={tabs}/>}
      {screen === 'model' && <SnowModel tabs={tabs}/>}
      {screen === 'ilce' && <DistrictDemo/>}
      {screen === 'modul1' && <SnowPanel key={path} example={example}/>}
      {screen === 'modul2' && <RoutePanel key={path} example={example}/>}
    </Suspense>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
