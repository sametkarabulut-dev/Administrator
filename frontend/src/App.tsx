import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Building2, MapPin, Menu, MessageCircleQuestion, Satellite, ShieldPlus, Snowflake, Route, Waypoints, ArrowLeft, PanelLeftClose } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import 'maplibre-gl/dist/maplibre-gl.css'
import './style.css'
import './snow.css'
import AgentPanel from './AgentPanel'
import RoutePanel from './RoutePanel'

const DistrictDemo = lazy(() => import('./DistrictDemo'))
const SnowPanel = lazy(() => import('./SnowPanel'))
const CityMap = lazy(() => import('./CityMap'))
const SatelliteRoads = lazy(() => import('./SatelliteRoads'))
const SnowModel = lazy(() => import('./SnowModel'))
const MonthlySnow = lazy(() => import('./MonthlySnow'))

function page() {
  const id = location.hash.slice(1)
  return ['modul3', 'modul2', 'modul1', 'ilce', 'uydu', 'aylar', 'model', 'sehir'].includes(id.split('/')[0]) ? id : 'sehir'
}

history.replaceState({ internal: Boolean(history.state?.internal) }, '')

function App() {
  const [path, setScreen] = useState(page)
  const [screen, example] = path.split('/')
  const [hidden, setHidden] = useState(false)
  const [detail, setDetail] = useState(false)
  const canBack = detail || screen !== 'sehir' || example === 'tipi' || history.state?.internal
  function back() {
    setHidden(false)
    if (history.state?.detail || history.state?.internal) history.back()
    else {
      history.replaceState({internal:false}, '', '#sehir')
      setScreen('sehir')
      window.scrollTo(0, 0)
    }
  }
  useEffect(() => {
    function navigate() { setHidden(false); setScreen(page()); window.scrollTo(0, 0) }
    function sync() { setDetail(Boolean(history.state?.detail)) }
    function change() {
      if (history.state?.detail) {
        // The previous panel unmounted. Skip its temporary detail entry.
        window.addEventListener('popstate', change, {once:true})
        return history.back()
      }
      if (!history.state) history.replaceState({internal:true}, '')
      sync(); navigate()
    }
    sync()
    window.addEventListener('hashchange', change)
    window.addEventListener('detailchange', sync)
    function pop() { if (page() === path) sync() }
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('detailchange', sync)
      window.removeEventListener('popstate', pop)
    }
  }, [path])
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (canBack && event.key === 'Escape' && !event.defaultPrevented && !event.repeat) back()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [canBack])
  const archive = screen === 'uydu' || screen === 'aylar' || screen === 'model'
  const tabs = <div className="levels">
    <button aria-pressed={screen === 'uydu'} onClick={() => location.hash = 'uydu'}>Uydu</button>
    <button aria-pressed={screen === 'aylar'} onClick={() => location.hash = 'aylar'}>Aylık kar</button>
    <button aria-pressed={screen === 'model'} onClick={() => location.hash = 'model'}>Kar tahmini</button>
  </div>
  return <div className={hidden ? 'workspace collapsed' : 'workspace'}>
    <header>
      {canBack ? <button className="go-back" onClick={back} title="Geri (Esc)"><ArrowLeft size={17}/>Geri</button>
        : <ShieldPlus size={31} color="#65caff" />}
      <strong>Kış Kalkanı</strong><span>{screen === 'modul3' ? 'Modül 3' : screen === 'modul1' ? 'Modül 1' : screen === 'modul2' ? 'Modül 2' : screen === 'ilce' ? 'Senaryo' : archive ? 'Arşiv' : 'Bitlis'}</span>
      <button aria-label={hidden ? 'Paneli aç' : 'Paneli kapat'} onClick={() => setHidden(!hidden)}>
        {hidden ? <Menu size={19}/> : <PanelLeftClose size={18}/>}
      </button>
    </header>
    <nav aria-label="Haritalar" onClick={() => setHidden(false)}>
      <span><MapPin size={16}/>Bitlis</span>
      <button aria-pressed={screen === 'sehir'} onClick={() => location.hash = 'sehir'}><Building2 size={17}/>3D Bitlis</button>
      <button aria-pressed={archive} onClick={() => location.hash = 'uydu'}><Satellite size={17}/>Kar arşivi</button>
      <button aria-pressed={screen === 'ilce'} onClick={() => location.hash = 'ilce'}><Waypoints size={17}/>İlçeler</button>
      <button aria-pressed={screen === 'modul1'} onClick={() => location.hash = 'modul1'}><Snowflake size={17}/>Yollar</button>
      <button aria-pressed={screen === 'modul2'} onClick={() => location.hash = 'modul2'}><Route size={17}/>Rota</button>
      <button aria-pressed={screen === 'modul3'} onClick={() => location.hash = 'modul3'}><MessageCircleQuestion size={17}/>Ajan</button>
    </nav>
    <Suspense fallback={<p>Harita yükleniyor…</p>}>
      {screen === 'sehir' && <CityMap key={path} lake={example === 'gol'} storm={example === 'tipi'}/>}
      {screen === 'uydu' && <SatelliteRoads tabs={tabs}/>}
      {screen === 'aylar' && <MonthlySnow tabs={tabs}/>}
      {screen === 'model' && <SnowModel tabs={tabs}/>}
      {screen === 'ilce' && <DistrictDemo/>}
      {screen === 'modul1' && <SnowPanel key={path} example={example}/>}
      {screen === 'modul2' && <RoutePanel key={path} example={example}/>}
      {screen === 'modul3' && <AgentPanel/>}
    </Suspense>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
