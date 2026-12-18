import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowUpRight, MessageCircleQuestion } from 'lucide-react'
import places from '../../shared/data/competition/yerlesimler.json'
import { answer, parseQuestion, type Answer } from './decision'
import { loadRoute, type Dashboard } from './routing'
import './agent.css'
import { ChatHelp } from './ChatHelp'

const AgentMap = lazy(() => import('./AgentMap'))
const examples = [
  "Saat 10:00'da Taşlıyamaç'tan ambulans çıkarsa hangi hastaneye gider, hangi yoldan?",
  "Gölkenarı'ndan saat 07:00'de standart araçla hastaneye gidilebilir mi?",
  "K06 saat 03:00 standart araçla en yakın hastaneye ulaşabilir mi?"
]
const demo = import.meta.env.MODE === 'jury'
type ResponseData = {result:Answer, data:Dashboard}

async function ask(soru:string,signal:AbortSignal,yerel:boolean):Promise<ResponseData> {
  if (demo) {
    const params = parseQuestion(soru,[...places.merkezler,...places.koyler])
    const data = await loadRoute(new URLSearchParams(params).toString(),signal)
    return {result:answer(soru,params,{...data,hava_verisi:'senaryo'}),data}
  }
  const response = await fetch('/api/ajan?harita=true',{
    method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({soru,yerel})
  })
  const body = await response.json()
  if (!response.ok) throw Error(typeof body.detail==='string'?body.detail:'Ajan servisini kontrol edin.')
  return body
}

export default function AgentPanel() {
  const [text,setText] = useState(examples[0])
  const [verify,setVerify] = useState(false)
  const [request,setRequest] = useState({question:examples[0],initial:true,verify:false})
  const [reply,setReply] = useState<ResponseData>()
  const [error,setError] = useState('')
  const data = reply?.data
  const result = reply?.result
  const source = data?.settlements.find(p=>p.id===result?.kaynak)
  useEffect(()=>{
    const controller = new AbortController()
    ask(request.question,controller.signal,!request.verify).then(value=>{
      if (controller.signal.aborted) return
      setReply(value)
      if (!request.initial && window.innerWidth<=850)
        requestAnimationFrame(()=>document.querySelector('.agent .decision')?.scrollIntoView())
    }).catch(e=>{
      if (!controller.signal.aborted) setError(e instanceof TypeError || e instanceof SyntaxError
        ? 'Servise ulaşılamadı. Bağlantıyı kontrol edip tekrar deneyin.' : e.message)
    })
    return ()=>controller.abort()
  },[request])
  function submit(question:string) {
    setText(question)
    setReply(undefined)
    setError('')
    setRequest({question,initial:false,verify})
  }
  return <main className="agent snow">
    <Suspense fallback={<div className="map" aria-busy="true" aria-label="3D harita yükleniyor"/>}>
      <AgentMap reply={reply}/>
    </Suspense>
    <aside>
      <h1><MessageCircleQuestion size={19}/> Karar ajanı</h1>
      <p className="hint">15 Ocak 2027 · Çıkış yerini, saati ve aracı yazın.</p>
      <form onSubmit={e=>{e.preventDefault();submit(text.trim())}}>
        <textarea aria-label="Hastane rotası sorusu" rows={3} maxLength={500} required
          value={text} onChange={e=>setText(e.target.value)}/>
        <div className="examples" aria-label="Örnek sorular">{['Ambulans','Standart','Gece'].map((label,i)=>
          <button type="button" key={label} onClick={()=>submit(examples[i])}>{label}</button>)}</div>
        {!demo && <label className="agent-verify">
          <input type="checkbox" checked={verify} onChange={e=>setVerify(e.target.checked)}/>
          Soruyu DeepSeek ile de kontrol et
        </label>}
        <button className="ask" disabled={!text.trim()}>Rotayı sor <ArrowUpRight size={17}/></button>
      </form>
      {error ? <><p role="alert">{error}</p>
        <ChatHelp question={request.question} demo={demo}/></> : !result ? <p role="status">Rota hesaplanıyor…</p> :
        <section aria-live="polite">
          <div className="decision">
            <small>{source?.ad} · {result.saat} · {result.arac}{result.s4 && ' · S4'}</small>
            <b>{result.cevap}</b>
            <small>{demo?'Tarayıcıda hesaplandı · 15 Ocak 2027':(request.initial?'Örnek rota':result.model)+' · Hava '+result.hava_verisi}</small>
          </div>
          {result.arac==='standart' && !result.hedef && <button className="ask" type="button"
            onClick={()=>submit((result.s4?'S4 ':'')+result.kaynak+' saat '+result.saat+' 4x4 ile hastaneye ulaşabilir mi?')}>
            Aynı saatte 4×4 ile dene <ArrowUpRight size={17}/>
          </button>}
          <h2>Rota gerekçesi</h2>
          {result.gerekce.map(line=><p key={line}>{line}</p>)}
          <details><summary>JSON yanıtını göster</summary><pre>{JSON.stringify(result,null,2)}</pre></details>
        </section>}
    </aside>
  </main>
}
