import { lazy, Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Building2, MapPin, Menu, ShieldPlus, Snowflake, Waypoints, X } from 'lucide-react'
import { DistrictDemo } from './DistrictDemo'
import { SnowPanel } from './SnowPanel'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './style.css'
import './snow.css'

const CityMap = lazy(() => import('./CityMap'))

function App() {
  const [screen, setScreen] = useState(location.hash === '#sehir' ? 'sehir' : 'ag')
  const [hidden, setHidden] = useState(false)
  return <div className={hidden ? 'workspace collapsed' : 'workspace'}>
    <header>
      <ShieldPlus size={31} color="#65caff" />
      <strong>Kış Kalkanı</strong><span>{screen === 'ag' ? 'Modül 1' : 'Bitlis'}</span>
      <button aria-label={hidden ? 'Paneli aç' : 'Paneli kapat'} onClick={() => setHidden(!hidden)}>
        {hidden ? <Menu size={19}/> : <X size={18}/>}
      </button>
    </header>
    <nav>
      <span><MapPin size={16}/>Bitlis</span>
      <button aria-pressed={screen === 'ag'} onClick={() => setScreen('ag')}><Snowflake size={17}/>Yarışma ağı</button>
      <button aria-pressed={screen === 'sehir'} onClick={() => setScreen('sehir')}><Building2 size={17}/>3D Bitlis</button>
      <button aria-pressed={screen === 'ilce'} onClick={() => setScreen('ilce')}><Waypoints size={17}/>İlçe ağı</button>
    </nav>
    {screen === 'sehir' ? <Suspense fallback={<p>Şehir modeli yükleniyor…</p>}><CityMap /></Suspense>
      : screen === 'ilce' ? <DistrictDemo /> : <SnowPanel />}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
