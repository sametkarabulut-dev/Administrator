// Tarayıcı hesaplarını aynı veri sürümündeki FastAPI sonuçlarıyla karşılaştır.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyze, loadRoute, record } from '../frontend/src/offline.ts'

const data = readFileSync(new URL('../frontend/dist-jury/scenario.json', import.meta.url), 'utf8')
const expected = JSON.parse(readFileSync(0, 'utf8'))
const storage = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  },
})
globalThis.fetch = async (url) => {
  assert.equal(url, '/scenario.json')
  return new Response(data)
}

const signal = new AbortController().signal
for (const [query, route] of expected) {
  assert.deepEqual((await loadRoute(query, signal)).route, route, query)
}
const query = 'kaynak=K09&saat=07:00&arac=standart'
const road = 'Y21'
assert.deepEqual((await loadRoute(query, signal)).route.yollar, [road])
const form = new FormData()
form.set('status', 'kapali')
form.set('actor', 'Test')
form.set('reason', 'Kapanış denemesi')
await record(road, form)
await record(road, form)
assert.equal((await analyze(0)).history.length, 1)
assert.ok(!(await loadRoute(query, signal)).route.yollar.includes(road))
console.log(expected.length, 'rota ve manuel kapanış statik demoda doğrulandı.')
