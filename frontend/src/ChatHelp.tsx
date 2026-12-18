import {useEffect, useRef, useState} from 'react'

type Message = {role:'user'|'assistant',content:string}
const web = 'https://chat.deepseek.com/'

export function ChatHelp({question,demo}:{question:string,demo:boolean}) {
  const [messages,setMessages] = useState<Message[]>([])
  const [draft,setDraft] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const thread = useRef<HTMLDivElement>(null)
  const pending = useRef<AbortController | null>(null)
  useEffect(()=>()=>pending.current?.abort(),[])
  useEffect(()=>{
    if(thread.current) thread.current.scrollTop = thread.current.scrollHeight
  },[messages,busy])

  async function send(text:string) {
    if (busy || !text.trim()) return
    const controller = new AbortController()
    pending.current = controller
    const next: Message[] = [...messages,{role:'user',content:text.trim()}]
    setMessages(next)
    setDraft('')
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/sohbet',{method:'POST',signal:controller.signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:next.slice(-5)})})
      const body = await response.json()
      if (!response.ok || !body.cevap) throw Error()
      setMessages([...next,{role:'assistant',content:body.cevap}])
    } catch {
      if (controller.signal.aborted) return
      setMessages(messages)
      setDraft(text)
      setError('DeepSeek bağlantısı kurulamadı. Tekrar deneyin veya web sohbetini açın.')
    } finally { if (!controller.signal.aborted) setBusy(false) }
  }

  return <div className="chat-help">
    {!messages.length ? <>
      <b>Daha detaylı bilgi almak için chatbota bağlanmak ister misiniz?</b>
      {demo ? <a className="ask" href={web} target="_blank" rel="noopener noreferrer">DeepSeek’e bağlan ↗</a> :
        <><small>Bağlanınca son sorunuz DeepSeek’e gönderilir.</small>
        <button className="ask" onClick={()=>send(question)}>DeepSeek’e bağlan</button></>}
    </> : <>
      <div className="heading"><b>DeepSeek</b><button onClick={()=>{
        pending.current?.abort(); setBusy(false); setMessages([]); setDraft(''); setError('')
      }}>Kapat</button></div>
      <div className="thread" role="log" ref={thread}>
        {messages.map((m,i)=><div key={i} className={m.role}>
          <small>{m.role==='user'?'Siz':'DeepSeek'}</small>{m.content}</div>)}
        {busy && <small>Yanıt bekleniyor…</small>}
      </div>
      <form onSubmit={e=>{e.preventDefault();void send(draft)}}>
        <textarea aria-label="DeepSeek mesajı" placeholder="Devamını sorun…" maxLength={500}
          rows={2} value={draft} onChange={e=>setDraft(e.target.value)}/>
        <button className="ask" disabled={busy || !draft.trim()}>Gönder</button>
      </form>
    </>}
    {error && <><small role="alert">{error}</small><a href={web} target="_blank" rel="noopener noreferrer">DeepSeek web sohbetini aç ↗</a></>}
  </div>
}
