import { useEffect, useState } from 'react'
import { Check, ClipboardCheck, Database, Route, ShieldPlus } from 'lucide-react'
import examples from '../../shared/data/competition/ornek_testler.json'
import { loadRoute } from './routing'
import { states } from './snow'
import './jury.css'

const repo = 'https://github.com/sametkarabulut-dev/Administrator'
const code = repo + '/blob/main/'
const modules = [
  {
    name: 'Temel sistem', icon: Database,
    items: [
      ['Veri aktarımı', '23 yerleşim ve 30 yol ilk açılışta SQLite’a yazılır.', 'Aktarım kodu', code+'backend/store.py'],
      ['Yerleşimler', 'Tatvan’ı seçin, köyleri nüfusa veya rakıma göre sıralayın.', 'Listeyi aç', '#modul1/yerlesimler'],
      ['Yol filtreleri', 'Durum, yol tipi ve hava bölgesini birlikte seçin.', 'Yolları aç', '#modul1/yollar'],
      ['Renkli harita', 'Yeşil açık, turuncu riskli, kırmızı kesik çizgi kapalı yolu gösterir.', 'Haritayı aç', '#modul1'],
      ['Durum ve geçmiş', 'Y01 için ad ve gerekçe girin. Geçmişte zaman ile eski ve yeni durumu görün.', 'Y01’i aç', '#modul1/Y01', 'Geçmiş', '#modul1/gecmis'],
      ['Komşu yerleşimler', 'Gölkenarı’ndan Tatvan’a Y21, Kartalkaya’ya Y22 bağlanır.', 'K09’u aç', '#modul1/K09'],
      ['REST API', 'Olmayan yol 404, geçersiz durum 400 döndürür.', 'API testleri', code+'backend/tests/test_roads.py'],
      ['Kurulum', 'Node.js 24 veya 26 ve uv ile Windows’ta baslat.cmd çalıştırın.', 'README', repo+'#readme'],
    ],
  },
  {
    name: 'Risk motoru ve rota', icon: Route,
    items: [
      ['Saatlik hava', '7 ilçe × 24 saat. Hizan 05.00 için 42 cm kar, 50 km/sa rüzgâr ve −12 °C.', 'Havayı gör', '#modul2/hava'],
      ['Risk hesabı', 'Y14 saat 07.00’de 3 puanla riskli. Beş etkeni ve manuel kaydı inceleyin.', 'Y14’ü aç', '#modul2/Y14'],
      ['En yakın hastane', '07.00’de 4x4 ile K06’dan Mutki’ye maliyet 17. Standart araçla K09’dan Tatvan’a 9.', 'K06 · 4x4', '#modul2/K06', 'K09 · Standart', '#modul2/K09'],
      ['Saat seçici', '03.00 ve 07.00 arasında geçiş yapıp yol renklerini karşılaştırın.', '03.00’ü aç', '#modul2/gece'],
      ['Risk ve rota testleri', 'Jürinin 5 yol ve 2 rota örneğini aşağıda yeniden hesaplayın.', '7 örneği gör', '#juri/testler', 'Birim testleri', code+'backend/tests/test_risk.py'],
      ['Git ve Pull Request', 'İki özellik dalı, dev ve main. İlk üç PR’da birleşme geçmişini izleyin.', 'PR kayıtları', repo+'/pulls?q=is%3Apr+is%3Amerged'],
      ['Otomatik testler', 'Her push ve PR’da Python testleri, arayüz testleri ve derleme çalışır.', 'CI sonuçları', repo+'/actions/workflows/tests.yml'],
    ],
  },
]

const evidence: Record<string, [string, string]> = {
  '1.1': ['Kalıcılık testi', 'Testte Y17 kapatılır. Uygulama aynı SQLite dosyasıyla yeniden açılır. Yolun kapalı kaldığı ve aynı güncellemenin ikinci bir geçmiş kaydı üretmediği doğrulanır.'],
  '1.7': ['Yerel API kontrolü', 'GET /api/roads/X isteği 404 döndürür. PATCH /api/roads/Y17 isteğinde geçersiz durum 400 döndürür. Yerel sunucuda /docs ekranından denenebilir.'],
  '1.8': ['Çalıştırma komutları', 'Proje dizininde npm --prefix frontend ci ve npm --prefix frontend run build komutlarını sırayla çalıştırın. Ardından uv run --project backend --locked python -m uvicorn backend.main:app --port 8000 komutuyla başlatın. Tarayıcıdan http://127.0.0.1:8000 adresini açın.'],
  '2.1': ['API sorgusu', 'GET /api/hava?ilce=Hizan&saat=05 · Bu örnekteki hava değerlerini görmek için Y04 ayrıntısını açın.'],
  '2.6': ['Dal geçmişi', 'PR #1 feature/saatlik-risk ve PR #2 feature/rota-haritasi dallarını dev dalına taşıdı. PR #3 ile dev dalı main dalına birleşti.'],
  '2.7': ['Doğrulanan çalıştırma', 'GitHub Actions 50140579722 · 2e1891f sürümü. Python testleri, arayüz testleri ve üretim derlemesi geçti.'],
}

function Evidence({id}: {id: string}) {
  const item = evidence[id]
  return item ? <details><summary>{item[0]}</summary><p>{item[1]}</p></details> : null
}

function Examples() {
  const [rows, setRows] = useState<{label:string, expected:string, actual:string, ok:boolean}[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  async function run() {
    setBusy(true)
    setRows([])
    setError(false)
    try {
      const results = await Promise.all(examples.map(async sample => {
        const kaynak = sample.sorgu?.split(' ')[0] ?? 'K06'
        const arac = sample.arac ?? '4x4'
        const query = new URLSearchParams({kaynak, arac, saat:sample.saat, s1:'false'})
        const data = await loadRoute(query.toString(), new AbortController().signal)
        const label = [sample.yol ?? kaynak, sample.saat, sample.arac].filter(Boolean).join(' · ')
        let expected, actual
        if (sample.yol) {
          const road = data.roads.find(r=>r.id===sample.yol)!
          expected = sample.beklenen_skor+' · '+states[sample.beklenen_durum as keyof typeof states]
          actual = road.skor+' · '+states[road.durum]
        } else {
          const r = data.route
          expected = [sample.beklenen_hedef,sample.beklenen_maliyet,...sample.beklenen_yollar!].join(' · ')
          actual = r.hedef ? [r.hedef,r.maliyet,...r.yollar].join(' · ') : r.durum
        }
        return { label, expected, actual, ok: actual===expected }
      }))
      setRows(results)
    } catch { setError(true) }
    finally { setBusy(false) }
  }
  return <section className="checks" id="tests">
    <div className="jury-title">
      <ClipboardCheck/><h2>Jürinin 7 örneği</h2>
      <button onClick={run} disabled={busy}>{busy ? 'Hesaplanıyor…' : 'Testleri çalıştır'}</button>
    </div>
    <p>Örnekler ilk yol durumlarını esas alır. Burada güncel kayıtlar kullanılır. Manuel değişiklikler sonucu etkileyebilir. S1 kapalıdır.</p>
    <div aria-live="polite">
      {error && <b>Sonuç alınamadı. Bağlantıyı kontrol edin.</b>}
      {rows.length>0 && <>
        <strong>{rows.filter(r=>r.ok).length} / {rows.length} sonuç eşleşti</strong>
        <table><thead><tr><th>Sorgu</th><th>Beklenen</th><th>Hesaplanan</th><th>Sonuç</th></tr></thead>
          <tbody>{rows.map(row=><tr key={row.label}><th>{row.label}</th><td>{row.expected}</td><td>{row.actual}</td>
            <td className={row.ok?'pass':'alert'}>{row.ok?'Eşleşti':'Fark var'}</td></tr>)}</tbody>
        </table>
      </>}
    </div>
  </section>
}

export default function Jury() {
  useEffect(() => {
    function scroll() {
      if (location.hash === '#juri/testler') document.getElementById('tests')?.scrollIntoView()
    }
    scroll()
    window.addEventListener('hashchange',scroll)
    return () => window.removeEventListener('hashchange',scroll)
  }, [])
  return <div className="jury">
    <div className="jury-bar"><ShieldPlus/><b>Kış Kalkanı</b><span>Bitlis · CodeNight</span>
      <a href={repo} target="_blank" rel="noreferrer">GitHub</a>
    </div>
    <div className="jury-intro">
      <div><h1>Jüri sunumu</h1><p>15 isterin her biri için bir uygulama ekranı, test veya kaynak bağlantısı seçin.</p></div>
      <a href="#juri/testler"><ClipboardCheck size={18}/> Örnekleri doğrula</a>
    </div>
    <div className="jury-links"><b>Haritalar</b>
      <a href="#sehir">3D Bitlis</a><a href="#uydu">Uydu görüntüsü</a><a href="#aylar">Aylık kar</a>
      <a href="#model">6 saatlik model</a><a href="#ilce">İlçe ağı</a><a href="#modul2/s1">S1 ve saatlik risk</a>
    </div>
    <div className="jury-grid">
      {modules.map(({name,items,icon:Icon},m)=><section key={name}>
        <div className="jury-title"><Icon/><div><small>Modül {m+1} · {items.length} ister</small><h2>{name}</h2></div>
          <a href={'#modul'+(m+1)}>Modül {m+1}’{m?'yi':'i'} aç</a>
        </div>
        {items.map(([title,detail,action,url,second,other],i)=><div className="criterion" key={title}>
          <span>{m+1}.{i+1}</span>
          <div><b>{title}</b><p>{detail}</p><Evidence id={(m+1)+'.'+(i+1)}/></div>
          <div>{[[action,url],[second,other]].map(([label,href])=>href &&
            <a key={label} href={href} target={href.startsWith('https')?'_blank':undefined} rel="noreferrer">{label}</a>)}</div>
        </div>)}
      </section>)}
    </div>
    <div className="jury-note"><Check size={16}/>Canlı demoda kayıtlar tarayıcıda tutulur. SQLite ve REST API yerel kurulumda çalışır. Kaynak ve CI bağlantıları için özel repo erişimi gerekir.</div>
    <Examples/>

  </div>
}
