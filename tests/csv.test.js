import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFuelCSV, planFuelImport, decodeCSV } from '../js/fuel-csv.js'
const header = 'Datum;Kilometerstand;Liter;Literpreis;Betrag;Währung;Kraftstoff;Vollgetankt;Notizen\r\n'
const row = '01.01.2020;1200;5,00;1,641;8,20;EUR;Diesel;Nein;"Ort; ""A"""'
test('CSV aus Windows und UTF-8, Notizen und bezahlter Betrag', () => {
  for (const enc of ['latin1', 'utf8']) {
    const [x] = parseFuelCSV(decodeCSV(Buffer.from(header + row, enc)))
    assert.equal(x.note, 'Ort; "A"')
    assert.equal(x.cost, 8.2)
    assert.equal(x.full, false)
  }
})
test('Gleicher Tag mit zwei Tachoständen, Wiederholung und Kostenbuchungen', () => {
  const rows = parseFuelCSV(header + row + '\n' + row.replace('1200', '1300'))
  const p = planFuelImport([...rows, ...rows], { fuel: [], costs: [] })
  assert.equal(p.fresh.length, 2)
  assert.equal(p.skipped.length, 2)
  assert.equal(planFuelImport(rows, { fuel: rows, costs: [] }).fresh.length, 0)
  assert.equal(
    planFuelImport(rows, { fuel: [], costs: [{ category: 'Kraftstoff', date: rows[0].date, cost: 8.2 }] })
      .fresh.length,
    0,
  )
})
test('Ungültige CSV vor dem Schreiben ablehnen', () => {
  for (const bad of ['USD', '', 'ABC']) assert.throws(() => parseFuelCSV(header + row.replace('EUR', bad)))
  assert.throws(() => parseFuelCSV(header + row.replace('01.01.', '30.02.')))
})
