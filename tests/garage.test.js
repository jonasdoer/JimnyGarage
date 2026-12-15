import test from 'node:test'
import assert from 'node:assert/strict'
import {
  seed,
  amounts,
  plus,
  ledger,
  odo,
  number,
  fuelStats,
  days,
  due,
  applyService,
  distances,
  total,
  clean,
  serviceCost,
} from '../js/model.js'
import { receipt } from '../js/ocr.js'

test('Leeres Profil enthält keine persönlichen Einträge', () => {
  const d = seed()
  assert.equal(odo(d), null)
  assert.equal(d.vehicle.vin, '')
  assert.equal(d.fuel.length + d.service.length + d.parts.length, 0)
  assert.equal(
    due(d).every((x) => x.level === 'unknown'),
    true,
  )
})
test('Eingaben mit Punkt oder Komma und deutschen Tausendern', () => {
  assert.equal(number('2.015', 0), 2015)
  assert.equal(number('1,875', 3), 1.875)
  assert.equal(number('1.875', 3), 1.875)
  assert.throws(() => number('1,875', 2))
  assert.throws(() => number('-1'))
})
test('Alle drei Rechenrichtungen und Rabatt', () => {
  const all = { l: 30, price: 1.75, cost: 51.5 }
  for (const k of Object.keys(all)) assert.deepEqual(amounts({ ...all, [k]: null, discount: 1 }), all)
  assert.throws(() => amounts({ l: 30 }))
  assert.throws(() => amounts({ l: 0, cost: 3 }))
})
const row = (km, l, full, day) => ({
  km,
  l,
  full,
  date: '2025-01-0' + day,
  price: 1.5,
  cost: l * 1.5,
  id: String(day),
})
test('Offene Abschnitte beeinflussen den Verbrauch nicht', () => {
  const d = seed()
  d.fuel = [row(100, 6, false, 1), row(120, 12, true, 2), row(240, 10, false, 3)]
  const s = fuelStats(d)
  assert.equal(s.avg, null)
  assert.equal(s.volume, 28)
  assert.equal(s.spent, 42)
})
test('Unsortierte Volltankungen, zwei Teilmengen und gewichtetes Mittel', () => {
  const d = seed()
  d.fuel = [
    row(1000, 25, true, 5),
    row(0, 35, true, 1),
    row(220, 15, false, 2),
    row(330, 7, false, 3),
    row(500, 14, true, 4),
    row(1200, 5, false, 6),
  ]
  const s = fuelStats(d)
  assert.deepEqual(
    s.segments.map((x) => x.avg),
    [7.2, 5],
  )
  assert.equal(s.avg, 6.1)
  assert.equal(s.dist, 1000)
  assert.equal(s.perKm, 0.0915)
  d.fuel[0].km = 1500
  d.fuel[5].km = 1700
  assert.equal(fuelStats(d).avg, 6100 / 1500)
  assert.equal(fuelStats(d, { from: '2025-01-05' }).avg, 2.5)
})
test('Zeitgrenze, Reststrecke und Warnschwelle', () => {
  const d = seed()
  d.service = [{ id: 'one', name: 'Öl', jobs: ['m0'], km: 2000, date: '2024-02-29' }]
  const oil = (t) => due(d, t).find((x) => x.id === 'm0')
  assert.equal(oil('2024-08-03').km, 17000)
  assert.equal(oil('2024-08-03').date, '2025-02-28')
  assert.equal(oil('2025-01-31').level, 'soon')
  assert.equal(oil('2025-03-01').level, 'late')
  d.manualKm = 16000
  assert.equal(oil('2024-03-01').level, 'soon')
  d.settings.warnKm = 250
  assert.equal(oil('2024-03-01').level, 'good')
  d.manualKm = 18000
  assert.equal(oil('2024-03-01').level, 'late')
})
test('Zeitrechnung unabhängig von Sommerzeit und ungleichen Monatslängen', () => {
  assert.equal(plus('2024-01-31', 1), '2024-02-29')
  assert.equal(days('2025-03-31', '2025-03-29'), 2)
})
test('Mehrere Arbeiten und feste Termine in einem Eintrag', () => {
  const d = seed(),
    p = d.plans[0]
  p.dueDate = '2025-01-20'
  const entry = { id: 'a', km: 2000, date: '2025-01-18', jobs: ['m0', 'm1'] }
  applyService(d, entry)
  d.service.push(entry)
  const list = due(d, '2025-02-01')
  assert.equal(list.filter((x) => x.date === '2026-01-18').length, 2)
  assert.equal(list.find((x) => x.id === 'm12').level, 'unknown')
})
test('Keine Mehrfachzählung von verknüpften Teilen, Material und Rechnung', () => {
  const d = seed()
  d.parts = [{ price: 14 }]
  d.fuel = [row(0, 25, true, 1)]
  d.service = [{ date: '2025-01-07', cost: 50, material: 14, labour: 36 }]
  d.costs = [{ date: '2025-01-10', cost: 2.99 }]
  assert.equal(total(ledger(d)), 90.49)
  assert.equal(serviceCost({ labour: 1.1, material: 2.2 }), 3.3)
})
test('Aus einem Beleg werden nur belegbare Felder übernommen', () => {
  const r = receipt(
    'JET\nTestweg 10\n12345 Testort\n01.04.25 08:15\nBeleg-Nr. 24531\nDiesel\n30,00 L x 1,750 EUR/L\nRabatt 1,00 EUR\nGesamt 51,50 EUR',
  )
  assert.deepEqual(r, {
    station: 'JET',
    date: '2025-04-01',
    time: '08:15',
    address: 'Testweg 10',
    city: '12345 Testort',
    kind: 'Diesel',
    l: 30,
    price: 1.75,
    cost: 51.5,
    discount: 1,
    receipt: '24531',
  })
  assert.deepEqual(receipt('31.02.2025\nKeine Werte'), {})
})
test('Gleiche Ablesungen nicht doppelt zählen', () => {
  const d = seed()
  d.records = [
    { km: 200, date: '2025-03-01' },
    { km: 500, date: '2025-03-02' },
    { km: 500, date: '2025-03-02' },
  ]
  assert.equal(odo(d), 500)
  assert.deepEqual(distances(d), [{ km: 300, date: '2025-03-02' }])
})
