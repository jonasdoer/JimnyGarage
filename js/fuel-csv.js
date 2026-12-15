import { check, okDate, number, cents } from './model.js'

export function decodeCSV(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

// Semikolon-Export, auch mit Zeilenumbrüchen und doppelten Anführungszeichen in Notizen.
function table(text) {
  const rows = []
  let row = [],
    value = '',
    quoted = false,
    end = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') value += c
      else if (text[i + 1] === '"') {
        value += c
        i++
      } else {
        quoted = false
        end = true
      }
    } else if (c === ';' || c === '\n') {
      row.push(value.trim())
      value = ''
      end = false
      if (c === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else if (c === '"' && !value && !end) quoted = true
    else {
      check(!end || !c.trim(), 'CSV-Feld nach Anführungszeichen fehlerhaft.')
      value += c
    }
  }
  check(!quoted, 'Unvollständiges CSV-Feld.')
  return rows
}

export function parseFuelCSV(text) {
  const [headers, ...rows] = table(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n')
  const required = [
    'Datum',
    'Kilometerstand',
    'Liter',
    'Literpreis',
    'Betrag',
    'Währung',
    'Kraftstoff',
    'Vollgetankt',
  ]
  check(
    headers && new Set(headers).size === headers.length && required.every((k) => headers.includes(k)),
    'Bitte den Tankbeleg-Export mit Semikolon, Kilometerstand und Vollgetankt auswählen.',
  )
  check(rows.length, 'Keine Tankvorgänge gefunden.')
  return rows.map((row, i) => {
    try {
      check(row.length === headers.length, 'Spaltenzahl stimmt nicht.')
      const v = (k) => row[headers.indexOf(k)] || ''
      const date = v('Datum').split('.').reverse().join('-')
      check(okDate(date), 'Datum bitte als TT.MM.JJJJ angeben.')
      const km = number(v('Kilometerstand'), 0),
        l = number(v('Liter'), 3),
        price = number(v('Literpreis'), 3),
        cost = number(v('Betrag'), 2)
      check(km !== null && l > 0 && price > 0 && cost > 0, 'Kilometerstand, Menge oder Kosten fehlen.')
      check(v('Währung').toUpperCase() === 'EUR', 'Nur Euro werden unterstützt.')
      check(/^(ja|nein)$/i.test(v('Vollgetankt')), 'Vollgetankt muss Ja oder Nein sein.')
      const brand = v('Tankstelle Marke'),
        name = v('Tankstelle Name')
      const kind = v('Kraftstoff')
      check(kind, 'Kraftstoff fehlt.')
      return {
        id: 'csv_' + date + '_' + km + '_' + Math.round(l * 1000) + '_' + cents(cost),
        date,
        km,
        l,
        price,
        cost,
        kind,
        full: v('Vollgetankt').toLowerCase() === 'ja',
        station: [...new Set([brand, name].filter(Boolean))].join(' · '),
        address: v('Tankstelle Adresse'),
        receipt: v('Belegnummer'),
        note: v('Notizen'),
        sourceBrand: brand,
        sourceStation: name,
        sourceTax: v('MwSt-Satz'),
        sourceVAT: v('MwSt-Betrag'),
        sourceTrip: v('Geschäftsfahrt'),
        sourceDistance: v('Distanz'),
        sourceConsumption: v('Verbrauch'),
      }
    } catch (e) {
      throw Error('Tankvorgang ' + (i + 1) + ' · ' + e.message)
    }
  })
}

export function planFuelImport(rows, d) {
  const fresh = [],
    skipped = []
  const existing = new Map(d.fuel.map((x) => [x.km, x]))
  const ids = new Set(d.fuel.map((x) => x.id))
  const costs = new Set(
    d.costs.filter((x) => x.category === 'Kraftstoff').map((x) => x.date + '_' + cents(x.cost)),
  )
  for (const x of rows) {
    const y = existing.get(x.km)
    if (ids.has(x.id) || y || costs.has(x.date + '_' + cents(x.cost))) {
      const same =
        y &&
        y.date === x.date &&
        y.l === x.l &&
        y.cost === x.cost &&
        y.kind === x.kind &&
        y.full === x.full &&
        y.price === x.price
      skipped.push({
        x,
        reason: same
          ? 'Schon vorhanden'
          : y
            ? 'Gleicher Kilometerstand'
            : ids.has(x.id)
              ? 'Bereits importiert'
              : 'Mögliche Kosten-Doppelbuchung',
      })
      continue
    }
    fresh.push(x)
    existing.set(x.km, x)
    ids.add(x.id)
  }
  return { fresh, skipped }
}
