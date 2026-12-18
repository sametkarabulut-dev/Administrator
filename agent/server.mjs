import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import locations from '../shared/data/competition/yerlesimler.json' with { type:'json' }
import { parseQuestion, answer, QuestionError } from '../frontend/src/decision.ts'
import { interpret, chat } from './deepseek.mjs'

const places = [...locations.merkezler,...locations.koyler]
const core = process.env.CORE_URL || 'http://127.0.0.1:8000'
const key = () => process.env.SERVICE_KEY || (process.env.SERVICE_KEY_FILE
  ? readFileSync(process.env.SERVICE_KEY_FILE,'utf8').trim()
  : '')
if (!key()) throw Error('Servis anahtarı gerekli.')

createServer(async (req,res) => {
  const id = randomUUID()
  const log = (step,fields={}) => console.log(JSON.stringify({time:new Date(),id,step,...fields}))
  function send(status,body) {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
    res.end(JSON.stringify(body))
  }
  if (req.method==='GET' && req.url==='/health') return send(200,{status:'ok',service:'agent'})
  if (req.method!=='POST'||!['/sor','/sor?map=1','/sohbet'].includes(req.url)) return send(404,{detail:'POST /sor kullanın.'})
  const chatting = req.url==='/sohbet'
  if (chatting && req.headers['x-service-key']!==key()) return send(401,{detail:'Servis anahtarı geçersiz.'})
  log('alındı')
  try {
    let body=''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body+=chunk
      if (body.length>(chatting?16000:4096)) throw new QuestionError('İstek çok büyük.')
    }
    let request
    try { request=JSON.parse(body) } catch { throw new QuestionError('Geçerli JSON gönderin.') }
    if (chatting) {
      if (!process.env.DEEPSEEK_API_KEY) return send(503,{detail:'DeepSeek yapılandırılmadı.'})
      log('sohbet başladı')
      const cevap = await chat(request?.messages)
      log('sohbet yanıtı')
      return send(200,{cevap})
    }
    const question=request?.soru
    if (typeof question!=='string'||!question.trim()||question.length>500)
      throw new QuestionError('1–500 karakterlik bir soru yazın.')
    // Eksik veya çelişkili bir soruyu modelin tahminle tamamlamasına izin verme.
    let params = parseQuestion(question,places)
    let model = 'Yerel çözümleyici'
    if (!request.yerel && process.env.DEEPSEEK_API_KEY) {
      log('DeepSeek çağrısı')
      try {
        params = await interpret(question,places,params)
        model = 'DeepSeek Flash'
      } catch (error) { log('yerel çözümleyiciye geçildi',{type:error.name,status:error.status}) }
    }
    log('çözümlendi',params)
    log('çekirdek çağrısı')
    const response = await fetch(core+'/internal/plan?'+new URLSearchParams(params),{
      headers:{'X-Service-Key':key()}, signal:AbortSignal.timeout(5000), redirect:'error'
    })
    log('çekirdek yanıtı',{status:response.status})
    if (!response.ok) {
      if (response.status===503) {
        log('hava verisi yok',{status:503})
        return send(503,{detail:'Hava verisi ve son bilinen kayıt bulunamadı.'})
      }
      throw Error('Çekirdek hatası')
    }
    const data=await response.json()
    log('hava',{kaynak:data.hava_verisi})
    const result=answer(question,params,data)
    result.model=model
    log('yanıt',{hedef:result.hedef,rota:result.rota,maliyet:result.maliyet})
    send(200,req.url==='/sor?map=1'?{result,data}:result)
  } catch (error) {
    const input=error instanceof QuestionError
    log('hata',{type:error.name,status:input?400:502})
    send(input?400:502,{detail:input?error.message:chatting?'DeepSeek yanıtı alınamadı.':'Çekirdek servis yanıtı alınamadı.'})
  }
}).listen(8001,process.env.HOST||'127.0.0.1')
