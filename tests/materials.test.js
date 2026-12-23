import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, ledger, due, preservePartHistory, linesFor, fromPart } from '../js/model.js'
import { lineCost } from '../js/materials.js'
import { shared, reconcile } from '../js/merge.js'
import { validation } from '../js/backup.js'

const oil = { id: 'oil', name: 'Motoröl', unit: 'l', pack: 5, price: 44.99, num: '' }
const filter = { id: 'filter', name: 'Ölfilter', num: 'F1', price: 12.99 }
const template = {
  id: 'change', name: 'Ölwechsel', category: 'Wartung', jobs: ['m0', 'm1'],
  parts: ['oil', 'filter'], lines: [{ ...fromPart(oil), qty: 4 }, fromPart(filter)],
}

test('Teilmenge zum Literpreis, Stückpreis und unbekannte Preise', () => {
  assert.equal(fromPart(oil).qty, null)
  assert.equal(lineCost(template.lines[0]), 35.99)
  assert.equal(lineCost(template.lines[1]), 12.99)
  assert.equal(lineCost({ ...template.lines[0], price: null }), null)
  assert.equal(lineCost({ ...template.lines[0], price: 0 }), 0)
})

test('Vorlage beeinflusst weder Fälligkeiten noch Kosten und bleibt beim Kopieren unabhängig', () => {
  const d = seed()
  d.templates.push(template)
  assert.equal(ledger(d).length, 0)
  assert.ok(due(d).every(x => !x.last))
  const lines = linesFor(template, d)
  lines[1].price = 99
  assert.equal(template.lines[1].price, 12.99)
})

test('Alte Teileverknüpfungen behalten ihre Bezeichnung und keine erfundenen Kosten', () => {
  const d = seed()
  d.parts.push({ ...filter })
  d.service.push({ parts: ['filter'], material: 17 })
  preservePartHistory(d, 'filter')
  d.parts.length = 0
  const [line] = linesFor(d.service[0], d)
  assert.equal(line.name, 'Ölfilter')
  assert.equal(line.price, null)
  assert.equal(line.qty, null)
  assert.equal(d.service[0].material, 17)
})

test('Sicherungen mit und ohne Vorlagen, ungültige Mengen und kaputte Positionen', () => {
  const d = seed()
  delete d.templates
  assert.deepEqual(validation(d, new Map()).templates, [])
  d.parts.push(oil, filter)
  d.templates.push(structuredClone(template))
  validation(d, new Map())
  for (const qty of [-1, 0, 0.5, '1']) {
    d.templates[0].lines[1].qty = qty
    assert.throws(() => validation(d, new Map()))
  }
  d.templates[0].lines = [null]
  assert.throws(() => validation(d, new Map()))
})

test('Synchronisierung führt Vorlagen auch mit älterem Vergleichsstand einzeln zusammen', () => {
  const old = shared(seed())
  delete old.templates
  const a = { ...old, templates: [template] }
  const b = { ...old, templates: [{ ...template, id: 'other' }] }
  assert.equal(reconcile(old, a, old).result.templates.length, 1)
  assert.equal(reconcile(old, a, b).result.templates.length, 2)
  assert.equal(reconcile(a, a, { ...a, templates: [] }).result.templates.length, 0)
})
