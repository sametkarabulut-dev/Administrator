import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MapPin, Menu, ShieldPlus, Snowflake, Waypoints, X } from 'lucide-react'
import { DistrictDemo } from './DistrictDemo'
import { SnowPanel } from './SnowPanel'
import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import './style.css'
import './snow.css'

function App() {
  const [districts, setDistricts] = useState(false)
  const [hidden, setHidden] = useState(false)
  return <div className={hidden ? 'workspace collapsed' : 'workspace'}>
    <header>
      <ShieldPlus size={31} color="#65caff" />
      <strong>Kış Kalkanı</strong><span>{districts ? 'Demo' : 'Modül 1'}</span>
      <button aria-label={hidden ? 'Paneli aç' : 'Paneli kapat'} onClick={() => setHidden(!hidden)}>
        {hidden ? <Menu size={19}/> : <X size={18}/>}
      </button>
    </header>
    <nav>
      <span><MapPin size={16}/>Bitlis</span>
      <button aria-pressed={!districts} onClick={() => setDistricts(false)}><Snowflake size={17}/>Yarışma ağı</button>
      <button aria-pressed={districts} onClick={() => setDistricts(true)}><Waypoints size={17}/>İlçe ağı</button>
    </nav>
    {districts ? <DistrictDemo /> : <SnowPanel />}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
