import assert from 'node:assert/strict'
import test from 'node:test'
import { impactRanking, people } from '../src/impact.ts'
import places from '../../shared/data/competition/yerlesimler.json' with { type: 'json' }
import roads from '../../shared/data/competition/yollar.json' with { type: 'json' }
import alert from '../../shared/data/competition/S1_kapatma_listesi.json' with { type: 'json' }

const settlements = [...places.merkezler, ...places.koyler]
function network(extra = []) {
  return { settlements, roads: roads.map(r => ({
    ...r, scenario: extra.includes(r.id) ? 'kapali' : r.durum,
  })) }
}

test('S1 · mevcut izolasyon yeni kayıp sayılmaz, alternatif rota ve açılma ayrı gösterilir', () => {
  const data = network(alert.kapatilan_yollar)
  const copy = structuredClone(data)
  const results = impactRanking(data)
  assert.deepEqual(data, copy)
  const road = id => results.find(r => r.road.id === id)
  assert.equal(results[0].road.id, 'Y17')
  assert.equal(road('Y17').population, 840)
  assert.equal(people(road('Y17').isolated), 1755)
  assert.equal(road('Y08').population, 795)
  assert.equal(people(road('Y08').isolated), 120)
  assert.equal(road('Y28').population, 0)
  assert.equal(road('Y28').delayed, 770)
  assert.deepEqual(road('Y28').detours.map(r => [r.before.km, r.after.km]), [[6,31],[15,22]])
})

// Dijkstra'dan bağımsız denetim. Bir hastaneden diğer düğümlere olan
// uzaklıkları tüm kenarlar üzerinden V-1 kez gevşet (Bellman-Ford).
function distances(data) {
  const d = Object.fromEntries(data.settlements.map(s => [s.id, s.hastane ? 0 : Infinity]))
  for (let i = 1; i < data.settlements.length; i++) {
    for (const { baslangic: a, bitis: b, uzunluk_km: km, scenario } of data.roads) {
      if (scenario === 'kapali') continue
      d[a] = Math.min(d[a], d[b] + km)
      d[b] = Math.min(d[b], d[a] + km)
    }
  }
  return d
}

for (const [name, extra] of [['Başlangıç', []], ['S1', alert.kapatilan_yollar], ['Tümü kapalı', roads.map(r => r.id)]]) {
  test(name + ' · tüm yolların etkisi bağımsız hesapla aynı', () => {
    const data = network(extra)
    const before = distances(data)
    const result = impactRanking(data)
    assert.equal(result.length, roads.length)
    for (const row of result) {
      const trial = structuredClone(data)
      const selected = trial.roads.find(r => r.id === row.road.id)
      selected.scenario = selected.scenario === 'kapali' ? 'acik' : 'kapali'
      const after = distances(trial)
      const ids = list => list.map(c => c.village.id).sort()
      const villages = places.koyler.map(v => v.id)
      assert.deepEqual(ids(row.isolated), villages.filter(k => !isFinite(after[k])).sort())
      assert.deepEqual(ids(row.access), villages.filter(k => isFinite(after[k]) !== isFinite(before[k])).sort())
      assert.deepEqual(ids(row.detours), villages.filter(k =>
        isFinite(after[k]) && isFinite(before[k]) && after[k] !== before[k]).sort())
      for (const c of [...row.detours, ...row.access, ...row.rerouted]) {
        assert.equal(c.before?.km ?? Infinity, before[c.village.id])
        assert.equal(c.after?.km ?? Infinity, after[c.village.id])
      }
    }
  })
}
