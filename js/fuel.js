import { decodeCSV, parseFuelCSV, planFuelImport } from './fuel-csv.js'
import { tick, refresh, close, notify } from './ui.js'
import { link as connection } from './database.js'
import { amounts, cents, fuelStats, today, recent, uid, check, number } from './model.js'
import { get, change, put, doc } from './database.js'
import {
  $,
  $$,
  btn,
  header,
  km,
  eur,
  fmt,
  date,
  metric,
  heading,
  row,
  empty,
  field,
  pair,
  h,
  round,
  link,
  modal,
  pick,
  delKey,
  dupe,
  actions,
  pages,
  getRow,
  run,
  values,
  icon,
} from './ui.js'
import { receipt, scan } from './ocr.js'
import { attached, inspect } from './documents.js'
export function scanActions() {
  return (
    '<div class="bar">' +
    btn('camera', 'Beleg scannen', 'ScanLine', 'btn primary grow') +
    round('library', 'Images', 'Aus Fotos wählen') +
    '</div>'
  )
}
export function fuelRow(x, seg, distance) {
  return row(
    'fuel:' + x.id,
    'Fuel',
    x.station || x.kind || 'Tankvorgang',
    date(x.date) +
      ' · ' +
      fmt(x.l, 2) +
      ' l · ' +
      (x.full ? 'Voll' : 'Teil') +
      (distance > 0 ? ' · ' + km(distance) : '') +
      (seg ? ' · ' + fmt(seg.avg, 2) + ' l/100 km' : ''),
    eur(x.cost),
  )
}
pages.fuel = () => {
  const d = get(),
    s = fuelStats(d),
    previous = new Map(s.rows.map((x, i) => [x.id, s.rows[i-1]?.km]))
  return (
    header(
      'Tankbuch',
      d.fuel.length + (d.fuel.length === 1 ? ' Tankvorgang' : ' Tankvorgänge'),
      round('fuel', 'Plus', 'Manuell eintragen', 'accent'),
    ) +
    '<div class="columns"><section>' +
    scanActions() +
    btn('fuel', 'Tankvorgang eintragen', 'Plus', 'btn wide') +
    btn('importFuel', 'CSV importieren', 'FolderDown', 'btn wide') +
    '<div class="grid">' +
    metric('Ø Verbrauch', fmt(s.avg, 2), 'l/100 km', 'Gauge') +
    metric('Gesamtkosten', fmt(s.spent, 2), '€', 'Wallet') +
    metric('Getankt', fmt(s.volume, 2), 'l', 'Droplets') +
    metric('Reichweite', fmt(s.range), 'km', 'Route', 'vehicle') +
    '</div>' +
    (s.dist
      ? ''
      : '<p>Zwei Volltankungen mit Kilometerstand ergeben den ersten Verbrauchswert. Teilbetankungen zählen mit.</p>') +
    '<div class="card">' +
    row('go:stats', 'ChartNoAxesCombined', 'Statistiken', 'Verbrauch, Preise und Strecken') +
    '</div></section><section>' +
    heading('Tankverlauf') +
    '<small>Strecke seit dem vorherigen Tankstopp, auch bei Teilbetankungen.</small>' +
    '<div class="card">' +
    (d.fuel
      .slice()
      .sort(recent)
      .map((x) =>
        fuelRow(
          x,
          s.segments.find((y) => y.id === x.id),
          x.km - previous.get(x.id),
        ),
      )
      .join('') ||
      empty('Fuel', 'Noch keine Tankvorgänge', 'Scanne einen Beleg oder gib die Werte von Hand ein.')) +
    '</div></section></div>'
  )
}
actions.camera = () => pick((file) => openFuel('', file), 'image/*', true)
actions.library = () => pick((file) => openFuel('', file))
actions.fuel = (id) => openFuel(id)
function openFuel(id, file) {
  const d = get(),
    x = getRow('fuel', id) || {
      id: uid(),
      date: file ? '' : today(),
      full: true,
      kind: file ? '' : d.vehicle.fuel,
    }
  const stops = d.fuel.filter(t => t.id !== x.id).sort((a,b) => b.km - a.km)
  let photo = file,
    derived = '',
    scanning = false
  const f = modal(
    id ? 'Tankvorgang' : 'Tanken',
    '<div class="bar">' +
      btn('snap', 'Kamera', 'Camera', 'btn grow') +
      btn('browse', 'Fotos', 'Image', 'btn grow') +
      '</div><div id="reading" aria-live="polite"></div><div id="shot"></div>' +
      attached(x.id) +
      '<details id="ocrText"><summary>Belegtext übernehmen</summary>' +
      field('raw', 'Erkannter oder eingefügter Text', x.raw, 'area') +
      btn('extract', 'Werte übernehmen', 'ScanText') +
      '</details><div id="review"></div>' +
      pair(field('date', 'Datum', x.date, 'date', 'required'), field('time', 'Uhrzeit', x.time, 'time')) +
      field('km', 'Kilometerstand', x.km, 'n0', 'required placeholder="Tachostand in km"') +
      '<small id="tripDistance"></small>' +
      pair(field('l', 'Liter', x.l, 'n3'), field('price', 'Preis pro Liter (€)', x.price, 'n3')) +
      pair(field('cost', 'Bezahlt (€)', x.cost, 'n2'), field('discount', 'Rabatt (€)', x.discount, 'n2')) +
      '<small id="auto">Zwei Werte genügen. Der Betrag enthält bereits den Rabatt.</small>' +
      field('full', 'Tankfüllung', x.full ? 'yes' : 'no', [
        ['yes', 'Volltankung'],
        ['no', 'Teilbetankung'],
      ]) +
      field('kind', 'Kraftstoff', x.kind) +
      field('station', 'Tankstelle', x.station) +
      field('address', 'Straße und Hausnummer', x.address) +
      field('city', 'PLZ und Ort', x.city) +
      field('receipt', 'Belegnummer', x.receipt) +
      field('note', 'Notizen', x.note, 'area'),
    async (v) => {
      check(!scanning, 'Die Erkennung läuft noch.')
      const r = { ...x, ...v, ...amounts(v), full: v.full === 'yes' }
      if (
        Math.abs(cents(r.l * r.price - (v.discount || 0)) - cents(r.cost)) > 2 &&
        !confirm('Der Betrag weicht vom Rechenwert ab. Tatsächlich bezahlten Betrag übernehmen?')
      )
        return false
      if (
        !dupe(
          d.fuel,
          r,
          (y) => y.km === r.km || (r.receipt && y.receipt === r.receipt && y.station === r.station),
        )
      )
        return false
      if (!dupe(d.costs, r, (y) => y.date === r.date && y.cost === r.cost && y.category === 'Kraftstoff'))
        return false
      const files = new Map()
      await change((data) => {
        put(data, 'fuel', r)
        if (photo)
          doc(data, files, photo, 'Tankbelege', r.id, r.date, 'Tankbeleg · ' + (r.station || date(r.date)))
      }, files)
    },
    'Speichern',
    delKey('fuel', id),
  )
  const el = (k) => f.elements.namedItem(k)
  function tripDistance() {
    const hint = $('#tripDistance', f)
    hint.textContent = ''
    try {
      const current = number(el('km').value,0)
      const prev = stops.find(t => t.km < current)
      if (prev) hint.textContent = km(current - prev.km) + ' seit dem Tankstopp am ' + date(prev.date)
    } catch { /* Eingabe noch nicht vollständig */ }
  }
  tripDistance()
  el('km').addEventListener('input', tripDistance)
  const calc = (key) => {
    const keys = ['l', 'price', 'cost']
    if (derived === key) derived = ''
    if (derived) el(derived).value = ''
    const missing = keys.filter((k) => !el(k).value)
    $('#auto', f).textContent = 'Zwei Werte genügen. Der Betrag enthält bereits den Rabatt.'
    derived = ''
    if (missing.length !== 1) return
    try {
      const obj = amounts(Object.fromEntries([...keys, 'discount'].map((k) => [k, number(el(k).value, 3)])))
      derived = missing[0]
      el(derived).value = String(obj[derived]).replace('.', ',')
      $('#auto', f).textContent =
        { cost: 'Betrag', l: 'Tankmenge', price: 'Literpreis' }[derived] + ' berechnet'
    } catch {}
  }
  f.addEventListener('input', (e) => {
    e.target.closest('label')?.classList.remove('review')
    if (['l', 'price', 'cost', 'discount'].includes(e.target.name)) calc(e.target.name)
  })
  function parse() {
    const o = receipt(el('raw').value)
    derived = ''
    for (const key of [
      'date',
      'time',
      'l',
      'price',
      'cost',
      'discount',
      'station',
      'city',
      'address',
      'kind',
      'receipt',
    ]) {
      const a = el(key)
      a.value = typeof o[key] === 'number' ? String(o[key]).replace('.', ',') : (o[key] ?? '')
      a.closest('label').classList.add('review')
    }
    calc()
    $('#review', f).innerHTML =
      '<p class="notice">Bitte die markierten Felder mit dem Bon abgleichen und den Tachostand ergänzen. Fehlende Angaben bleiben offen.</p>'
  }
  actions.extract = () => {
    if (el('raw').value.trim()) parse()
  }
  actions.snap = () => pick(attach, 'image/*', true)
  actions.browse = () => pick(attach)
  actions.discardPhoto = () => {
    if (confirm('Neues Foto entfernen?')) {
      photo = null
      $('#shot').innerHTML = ''
      $('#reading', f).textContent = ''
    }
  }
  async function attach(file) {
    if (scanning || !f.isConnected) return
    scanning = true
    photo = file
    const box = $('#reading', f),
      shot = $('#shot', f),
      url = URL.createObjectURL(photo)
    shot.innerHTML =
      '<button data-a="peekPhoto" class="wide" type="button" aria-label="Beleg vergrößern"><img class="thumb" alt="Vorschau des Belegs"></button>' +
      link('discardPhoto', 'Foto entfernen')
    actions.peekPhoto = () => inspect(photo, 'Belegfoto')
    const im = $('img', shot)
    im.src = url
    im.onload = () => URL.revokeObjectURL(url)
    box.innerHTML = '<p class="notice">Beleg wird lokal gelesen …</p>'
    try {
      const data = await scan(file, (n) => (box.textContent = 'Erkennung · ' + n + ' %'))
      if (!f.isConnected || file !== photo) return
      el('raw').value = data.text
      if (
        data.text.trim() &&
        (!['l', 'price', 'cost', 'station', 'receipt'].some((k) => el(k).value) ||
          confirm('Bisherige Belegfelder durch die erkannten Angaben ersetzen?'))
      )
        parse()
      box.textContent = data.text.trim()
        ? 'Erkennung abgeschlossen'
        : 'Kein Text erkannt. Bitte manuell ergänzen.'
    } catch (e) {
      box.textContent = 'Lesen fehlgeschlagen. Foto bleibt erhalten. Bitte Text einfügen oder Daten eingeben.'
      console.warn(e)
    } finally {
      scanning = false
    }
  }
  if (photo) run(() => attach(photo))
}

actions.importFuel = () =>
  pick(async (file) => {
    check(file.size <= 8000000, 'Bitte eine CSV-Datei bis 8 MB wählen.')
    const rows = parseFuelCSV(decodeCSV(await file.arrayBuffer()))
    const before = get()
    const { fresh, skipped } = planFuelImport(rows, before)
    const full = fresh.filter((x) => x.full).length
    const petrol = fresh.filter((x) => /^benzin$/i.test(x.kind)).length
    const summary = (xs) =>
      xs
        .map(
          ({ x, reason }) =>
            '<p>' +
            h(
              [date(x.date), km(x.km), x.kind, fmt(x.l, 2) + ' l', eur(x.cost), reason]
                .filter(Boolean)
                .join(' · '),
            ) +
            '</p>',
        )
        .join('')
    const body =
      '<h2>' +
      fresh.length +
      ' neu · ' +
      skipped.length +
      ' übersprungen</h2>' +
      (fresh.length
        ? '<p>' +
          full +
          ' Volltankungen · ' +
          (fresh.length - full) +
          ' Teilbetankungen<br>' +
          fmt(
            fresh.reduce((a, x) => a + x.l, 0),
            2,
          ) +
          ' l · ' +
          eur(fresh.reduce((a, x) => a + cents(x.cost), 0) / 100) +
          '</p>'
        : '') +
      (petrol && /^diesel$/i.test(before.vehicle.fuel)
        ? tick('diesel', petrol + ' Benzin-Einträge als Diesel übernehmen')
        : '') +
      (fresh.length
        ? '<details><summary>Neue Einträge prüfen</summary>' +
          summary(fresh.map((x) => ({ x }))) +
          '</details>'
        : '') +
      (skipped.length
        ? '<details><summary>Übersprungene Einträge prüfen</summary>' + summary(skipped) + '</details>'
        : '') +
      '<small>Bestehende Einträge bleiben unverändert. Verbrauch und Strecken werden im Tankbuch neu berechnet.' +
      (connection?.url ? ' Der Geräteabgleich überträgt neue Einträge verschlüsselt an Google Drive.' : '') +
      '</small>'
    modal(
      'CSV-Import',
      body,
      fresh.length
        ? async (v) => {
            check(before === get(), 'Daten wurden geändert. CSV bitte erneut auswählen.')
            const add = fresh.map((x) =>
              v.diesel && /^benzin$/i.test(x.kind) ? { ...x, kind: 'Diesel' } : x,
            )
            await change((d) => {
              d.fuel = [...add, ...d.fuel]
            })
            close()
            refresh()
            notify(add.length + ' Tankvorgänge importiert')
            return false
          }
        : null,
      'Importieren',
    )
  }, '.csv,text/csv,application/vnd.ms-excel,text/plain')
