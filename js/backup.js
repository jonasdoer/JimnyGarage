import { linesFor, lineText } from './materials.js'
import {
  seed, upgrade, optionalLists,
  uid,
  check,
  okDate,
  clean,
  expenses,
  serviceCost,
  jobs,
  today,
  ledger,
  recent,
} from './model.js'
import { link, get, save, change, decode, encode, refs, readFile, put } from './database.js'
import {
  actions,
  pick,
  modal,
  close,
  refresh,
  go,
  download,
  notify,
  run,
  h,
  fmt,
  date,
  eur,
  km,
} from './ui.js'

const validId = (s) =>
  typeof s === 'string' &&
  /^[a-zA-Z0-9_-]{1,90}$/.test(s) &&
  !['__proto__', 'constructor', 'prototype'].includes(s)
const money = (n) => typeof n === 'number' && isFinite(n) && n >= 0 && n < 1e9
const whole = (n) => money(n) && Number.isInteger(n)
export function validation(d, files) {
  check(
    d.version === 3 &&
      d.vehicle &&
      d.settings &&
      typeof d.settings === 'object' &&
      typeof d.vehicle === 'object',
  )
  check(
    ['dark', 'light', 'auto'].includes(d.settings.theme) &&
      whole(d.settings.warnDays) &&
      whole(d.settings.warnKm) &&
      whole(d.settings.backupDays) &&
      okDate(d.settings.since),
  )
  check(d.manualKm == null || whole(d.manualKm))
  for (const [k, v] of Object.entries(d.vehicle))
    check(k === 'capacity' ? v == null || money(v) : typeof v === 'string')
  upgrade(d)
  const ids = new Set()
  for (const group of [
    'fuel',
    'service',
    ...optionalLists,
    'parts',
    'events',
    'drawings',
    'costs',
    'docs',
    'records',
    'plans',
  ]) {
    check(Array.isArray(d[group]))
    for (const x of d[group]) {
      check(x && validId(x.id) && !ids.has(x.id), 'Fehlerhafte oder doppelte Eintrags-ID.')
      ids.add(x.id)
      if (!['fuel', 'records'].includes(group)) check(typeof x.name === 'string' && x.name.trim())
      if (!['plans', 'drawings', 'parts', 'templates', 'guides', 'fluids', 'repairs'].includes(group) || x.date) check(okDate(x.date))
      if (['service', 'fuel', 'records'].includes(group) || x.km != null) check(whole(x.km))
      for (const k of ['material', 'hours', 'price', 'cost', 'labour', 'discount', 'l'])
        if (x[k] != null) check(money(x[k]))
      for (const k of ['everyKm', 'everyMonths', 'dueKm', 'warn']) if (x[k] != null) check(whole(x[k]))
      if (x.dueDate) check(okDate(x.dueDate))
      if (x.everyMonths) check(x.everyMonths <= 1200)
      if (group === 'fuel') check(x.l > 0 && x.price > 0 && x.cost > 0 && typeof x.full === 'boolean')
      if (optionalLists.includes(group)) {
        for (const k of ['related','drawing','guide','plan','linkedService','issue'])
          if (x[k]) check(validId(x[k]))
        if (group === 'fluids' && x.capacity != null) check(money(x.capacity) && x.capacity > 0)
        if (x.parts != null) check(Array.isArray(x.parts) && x.parts.every(validId))
        if (x.jobs != null) check(Array.isArray(x.jobs) && x.jobs.every(validId))
        if (x.target) check(okDate(x.target))
        if (x.estimate != null) check(money(x.estimate))
        if (group === 'guides') check(Array.isArray(x.parts))
        if (group === 'fluids') check(validId(x.plan))
      }
      if (group === 'service' && x.origin) check(validId(x.origin))
      if (group === 'service' || group === 'templates' || group === 'repairs') {
        check(Array.isArray(x.jobs) && Array.isArray(x.parts) && x.jobs.every(validId) && x.parts.every(validId))
        if (x.lines !== undefined) {
          check(Array.isArray(x.lines))
          for (const l of x.lines) {
            check(l && validId(l.part) && typeof l.name === 'string' && l.name.trim() &&
              typeof l.num === 'string' && ['Stk.', 'l'].includes(l.unit))
            if (l.forJob) check(validId(l.forJob))
            check(l.qty === null ? l.price === null :
              (l.unit === 'l' ? money(l.qty) : whole(l.qty)) && l.qty > 0)
            check(l.price === null || (money(l.price) && money(l.price * l.qty)))
          }
        }
      }
      if (group === 'parts') {
        check(typeof x.num === 'string')
        check(x.unit == null || ['Stk.', 'l'].includes(x.unit))
        if (x.unit === 'l') check(money(x.pack) && x.pack > 0 && (x.price == null || money(x.price / x.pack)))
      }
      if (group === 'drawings') {
        check(Array.isArray(x.files) && x.files.length && x.files.every(validId))
        if (x.pins)
          check(
            Array.isArray(x.pins) &&
              x.pins.every(
                (p) =>
                  p && typeof p.num === 'string' && typeof p.name === 'string' && money(p.x) && money(p.y),
              ),
          )
      }
      if (group === 'costs') check(money(x.cost))
      if (['costs', 'service', 'templates'].includes(group)) check(expenses.includes(x.category))
      if (group === 'docs')
        check(typeof x.category === 'string' && x.category && !(x.category in Object.prototype))
      for (const [k, v] of Object.entries(x))
        if (!['jobs', 'parts', 'pins', 'files'].includes(k) && !(k === 'lines' && ['service','templates','repairs'].includes(group)))
          check(v === null || ['number', 'boolean', 'string'].includes(typeof v))
    }
  }
  for (const key of refs(d))
    check(validId(key) && files.get(key)?.size, 'Unvollständige Sicherung. Eine Anlage fehlt.')
  return d
}
function legacy(o, files) {
  check(
    (o.v == null || o.v === 2) &&
      whole(o.km) &&
      ['fuel', 'parts', 'service'].every((k) => Array.isArray(o[k])),
    'Kein unterstütztes Jimny-Backup.',
  )
  const cur = get(),
    d = seed()
  d.vehicle = cur.vehicle
  d.hero = cur.hero
  d.drawings = cur.drawings
  d.settings = cur.settings
  d.manualKm = o.manualKm ?? o.km
  d.parts = o.parts.map((x) => ({
    id: x.id || uid(),
    num: x.num,
    name: x.name,
    note: x.note || '',
    category: 'Motor',
    unchecked: true,
  }))
  for (const row of o.service.slice().sort(recent)) {
    const id = row.id || uid(),
      p = d.plans.find((x) => clean(x.name) === clean(row.name)) || {
        id: uid(),
        name: row.name,
        category: 'Sonstiges',
      }
    if (!d.service.some((x) => x.jobs.includes(p.id))) {
      if (row.everyKm || row.everyMonths) {
        p.everyKm = row.everyKm || null
        p.everyMonths = row.everyMonths || null
        p.note = 'Aus früherer Sicherung'
      }
      put(d, 'plans', p)
    }
    d.service.push({
      id,
      date: row.date,
      km: row.km,
      cost: row.cost ?? null,
      name: row.name,
      category: 'Wartung',
      jobs: [p.id],
      parts: [],
    })
  }
  for (const x of o.fuel) {
    const id = x.id || uid()
    if (x.photo) {
      const b = decode(x.photo),
        key = uid()
      files.set(key, b)
      d.docs.push({
        file: key,
        id: uid(),
        owner: id,
        name: 'Tankbeleg · ' + date(x.date),
        date: x.date,
        category: 'Tankbelege',
        size: b.size,
        type: b.type,
      })
    }
    d.fuel.push({
      id,
      date: x.date,
      km: x.km,
      l: x.l,
      price: x.price,
      cost: x.cost,
      station: x.station || '',
      kind: 'Diesel',
      full: x.full,
    })
  }
  return d
}
export async function makeBackup() {
  const d = get(),
    pieces = ['{"format":"JimnyGarage-3","data":', JSON.stringify(d), ',"files":{']
  let count = 0
  for (const key of refs(d)) {
    if (count++) pieces.push(',')
    pieces.push(JSON.stringify(key) + ':', JSON.stringify(await encode(await readFile(key))))
  }
  check(d === get(), 'Daten wurden geändert. Bitte Sicherung wiederholen.')
  pieces.push('}}')
  return new Blob(pieces, { type: 'application/json' })
}
actions.backup = async () => {
  notify('Sicherung wird erstellt …')
  const b = await makeBackup()
  download(b, 'Jimny-' + today() + '.json')
  await change((d) => {
    d.settings.lastBackup = today()
  })
  refresh()
  notify('Download gestartet. Datei bitte sicher aufbewahren.')
}
export async function parseBackup(file) {
  const o = JSON.parse(await file.text()),
    files = new Map(),
    old = o.format !== 'JimnyGarage-3'
  if (!old) for (const [key, data] of Object.entries(o.files)) files.set(key, decode(data))
  const d = old ? legacy(o, files) : o.data
  if (old) for (const key of refs(d)) if (!files.has(key)) files.set(key, await readFile(key))
  return { d: validation(d, files), files, old }
}
actions.restore = () =>
  pick(async (f) => {
    check(
      !link?.url,
      'Bitte vor dem Ersetzen aller Daten unter Mehr die Verbindung trennen. Kopplungsdatei vorher sichern.',
    )
    notify('Sicherung wird geprüft …')
    const { d, files, old } = await parseBackup(f)
    if (
      !confirm(
        (old ? 'Scriptable / HTML' : 'PWA') +
          ' · ' +
          d.fuel.length +
          ' Tankvorgänge · ' +
          d.service.length +
          ' Arbeiten · ' +
          d.docs.length +
          ' Dokumente. Die Sicherung ersetzt den bisherigen Datenbestand' +
          (old ? ' außer Fahrzeugprofil, Zeichnungen und Einstellungen' : '') +
          '. Fortfahren?',
      )
    ) {
      notify('Abgebrochen')
      return
    }
    check(!link?.url, 'Verbindung zuerst trennen.')
    await save(d, files)
    close()
    go('garage')
    notify('Sicherung eingelesen')
  }, '.json,application/json,text/plain')
export async function loadProfile(file) {
  const z = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => /^(profil\.json|hero\.jpg|k[0-9a-f]{32}\.png)$/.test(e.name) && e.originalSize < 10000000,
  })
  check(z['profil.json'] && z['hero.jpg'], 'Bitte das unveränderte Privatpaket als ZIP auswählen.')
  const { initial, drawings } = JSON.parse(fflate.strFromU8(z['profil.json']))
  const files = new Map([['hero', new Blob([z['hero.jpg']], { type: 'image/jpeg' })]])
  for (const [key, data] of Object.entries(z))
    if (key.endsWith('.png')) files.set(key.slice(0, -4), new Blob([data], { type: 'image/png' }))
  validation({ ...seed(), ...initial, drawings }, files)
  const d = structuredClone(get())
  if (!d.vehicle.vin)
    d.vehicle = {
      ...initial.vehicle,
      ...d.vehicle,
      vin: initial.vehicle.vin,
      code: d.vehicle.code || initial.vehicle.code,
      catalog: initial.vehicle.catalog,
    }
  if (!d.hero) d.hero = 'hero'
  else if (d.hero === 'hero') files.delete('hero')
  if (d.manualKm == null) d.manualKm = initial.manualKm
  for (const x of initial.service)
    if (!d.service.some((y) => y.id === x.id || (y.km === x.km && clean(y.name) === clean(x.name))))
      d.service.push(x)
  for (const x of initial.parts)
    if (!d.parts.some((y) => y.id === x.id || clean(y.num) === clean(x.num))) d.parts.push(x)
  d.drawings.push(...drawings.filter((x) => !d.drawings.some((y) => y.id === x.id)))
  await save(d, files)
}
actions.profile = () =>
  pick(async (f) => {
    if (!confirm('Persönliches Profil, Foto, ursprüngliche Ölwechsel, Teile und Zeichnungen lokal ergänzen?'))
      return
    notify('Privatpaket wird geprüft …')
    await loadProfile(f)
    close()
    go('garage')
    notify('Privatpaket geladen')
  }, '.zip,application/zip,application/x-zip-compressed')
const tables = (d) => ({
  Kosten: [
    ['Datum', 'Kategorie', 'Bezeichnung', 'Betrag (€)'],
    ...ledger(d).map((x) => [x.date, x.category, x.name, x.cost]),
  ],
  Tankbuch: [
    [
      'Datum',
      'Zeit',
      'km',
      'Tankstelle',
      'Straße',
      'Ort',
      'Kraftstoff',
      'Liter',
      '€/l',
      'Bezahlt (€)',
      'Rabatt',
      'Voll',
      'Beleg',
      'Notiz',
    ],
    ...d.fuel.map((x) => [
      x.date,
      x.time,
      x.km,
      x.station,
      x.address,
      x.city,
      x.kind,
      x.l,
      x.price,
      x.cost,
      x.discount,
      x.full ? 'Ja' : 'Nein',
      x.receipt,
      x.note,
    ]),
  ],
  Service: [
    [
      'Datum',
      'km',
      'Arbeit',
      'Kategorie',
      'Betrag',
      'Eigenleistung',
      'Werkstatt',
      'Stunden',
      'Arbeit (€)',
      'Material (€)',
      'Teile',
      'Notiz',
    ],
    ...d.service.map((x) => [
      x.date,
      x.km,
      x.name,
      x.category,
      serviceCost(x),
      x.work,
      x.shop,
      x.hours,
      x.labour,
      x.material,
      used(x, d),
      x.note,
    ]),
  ],
  Teile: [
    [
      'OEM',
      'Name',
      'Baugruppe',
      'Hersteller',
      'Produktlinie',
      'Artikelnummer',
      'Viskosität / Sorte',
      'Einheit',
      'Gebinde (l)',
      'Alternativen',
      'Position',
      'Preis',
      'Quelle',
      'Einbau',
      'km',
      'Notiz',
    ],
    ...d.parts.map((x) => [
      x.num,
      x.name,
      x.category,
      x.maker,
      x.product,
      x.article,
      x.grade,
      x.unit || 'Stk.',
      x.pack,
      x.alt,
      x.position,
      x.price,
      x.source,
      x.date,
      x.km,
      x.note,
    ]),
  ],
  Vorlagen: [
    ['Arbeit', 'Kategorie', 'Material', 'Durchführung', 'Werkstatt'],
    ...(d.templates || []).map(x => [x.name, x.category, used(x, d), x.work, x.shop]),
  ],
  Fehler: [
    ['Datum','km','Bezeichnung','Status','Code','Symptome','Messwerte','Ursache','Maßnahmen'],
    ...d.issues.map(x=>[x.date,x.km,x.name,x.status,x.code,x.symptoms,x.measurements,x.cause,x.measures]),
  ],
  Reparaturplanung: [
    ['Termin','Arbeit','Status','Priorität','Material','Geschätzt (€)','Werkzeug','Notiz'],
    ...d.repairs.map(x=>[x.target,x.name,x.status,x.priority,used(x,d),x.estimate,x.tools,x.note]),
  ],
  Handbuch: [
    ['Baugruppe','Bereich','Bezeichnung','Quelle','Anleitung','Werkzeug','Drehmomente','Füllmengen','Link','Notiz'],
    ...d.guides.map(x=>[x.category,x.system,x.name,x.source,x.steps,x.tools,x.torque,x.fill,x.video,x.note]),
  ],
  Betriebsstoffe: [
    ['Bezeichnung','Manueller Eintrag','Spezifikation','Füllmenge (l)','Quelle','Notiz'],
    ...d.fluids.map(x=>[x.name,x.current,x.spec,x.capacity,x.source,x.note]),
  ],
  Zustand: [
    ['Stelle','Datum','km','Zustand','Beobachtung','Maßnahmen'],
    ...d.checks.map(x=>[x.name,x.date,x.km,x.status,x.note,x.treatment]),
  ],
  Wartungsplan: [
    ['Bezeichnung', 'Kategorie', 'Intervall km', 'Intervall Monate', 'Vorgabe Datum', 'Vorgabe km', 'Quelle'],
    ...d.plans.map((x) => [x.name, x.category, x.everyKm, x.everyMonths, x.dueDate, x.dueKm, x.note]),
  ],
  Termine: [
    ['Datum', 'Titel', 'Tage vorher', 'Erledigt', 'Notiz'],
    ...d.events.map((x) => [x.date, x.name, x.warn, x.done ? 'Ja' : 'Nein', x.note]),
  ],
})
const used = (x, d) =>
  [x.used, ...linesFor(x, d).map(lineText)]
    .filter(Boolean)
    .join(', ')
const xml = (s) =>
  h(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .slice(0, 32000)
const csv = (v) =>
  typeof v === 'number'
    ? String(v).replace('.', ',')
    : '"' + (/^[\s]*[=+@-]/.test(String(v)) ? "'" : '') + String(v ?? '').replaceAll('"', '""') + '"'
export function exportTables(excel) {
  const o = {},
    bytes = fflate.strToU8,
    ns = 'http://schemas.openxmlformats.org/',
    sheet = ns + 'spreadsheetml/2006/main',
    rel = ns + 'officeDocument/2006/relationships',
    rels = ns + 'package/2006/relationships'
  let sheets = '',
    links = '',
    types = ''
  Object.entries(tables(get())).forEach(([name, rows], i) => {
    const n = i + 1
    if (!excel) {
      o[name + '.csv'] = bytes('\ufeff' + rows.map((a) => a.map(csv).join(';')).join('\r\n'))
      return
    }
    sheets += '<sheet name="' + name + '" sheetId="' + n + '" r:id="r' + n + '"/>'
    links += '<Relationship Id="r' + n + '" Type="' + rel + '/worksheet" Target="worksheets/s' + n + '.xml"/>'
    types +=
      '<Override PartName="/xl/worksheets/s' +
      n +
      '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
    o['xl/worksheets/s' + n + '.xml'] = bytes(
      '<worksheet xmlns="' +
        sheet +
        '"><cols><col min="1" max="18" width="21" customWidth="1"/></cols><sheetData>' +
        rows
          .map(
            (a) =>
              '<row>' +
              a
                .map((v) =>
                  typeof v === 'number'
                    ? '<c><v>' + v + '</v></c>'
                    : '<c t="inlineStr"><is><t>' + xml(v) + '</t></is></c>',
                )
                .join('') +
              '</row>',
          )
          .join('') +
        '</sheetData></worksheet>',
    )
  })
  if (excel) {
    o['[Content_Types].xml'] = bytes(
      '<Types xmlns="' +
        ns +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        types +
        '</Types>',
    )
    o['_rels/.rels'] = bytes(
      '<Relationships xmlns="' +
        rels +
        '"><Relationship Id="r0" Type="' +
        rel +
        '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    )
    o['xl/workbook.xml'] = bytes(
      '<workbook xmlns="' + sheet + '" xmlns:r="' + rel + '"><sheets>' + sheets + '</sheets></workbook>',
    )
    o['xl/_rels/workbook.xml.rels'] = bytes(
      '<Relationships xmlns="' + rels + '">' + links + '</Relationships>',
    )
  }
  return fflate.zipSync(o)
}
actions.excel = () =>
  download(
    exportTables(true),
    'Jimny-' + today() + '.xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
actions.csv = () => download(exportTables(false), 'Jimny-CSV-' + today() + '.zip', 'application/zip')
actions.pdf = () => {
  const d = get(),
    v = d.vehicle,
    p = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true })
  let y = 0,
    num = 0
  function page() {
    if (num++) p.addPage()
    p.setFillColor(25, 49, 38).rect(0, 0, 210, 41, 'F')
    p.setTextColor(201, 226, 176)
      .setFont('helvetica', 'bold')
      .setFontSize(10)
      .text('JIMNY GARAGE    /    SERVICEHEFT', 17, 13)
    p.setTextColor(255).setFontSize(19).text([v.make, v.model, v.type].join(' ').slice(0, 38), 17, 25)
    p.setFont('helvetica', 'normal')
      .setFontSize(10)
      .text([v.year, v.series, v.vin].filter(Boolean).join('   /   ').slice(0, 72), 17, 34)
    p.setTextColor(85, 104, 96)
      .setFontSize(9)
      .text('Stand ' + date(today()) + '    /    ' + d.service.length + ' Einträge', 17, 285)
      .text('Seite ' + num, 193, 285, { align: 'right' })
    y = 55
  }
  page()
  if (!d.service.length) p.text('Keine Einträge', 17, y)
  for (const x of d.service.slice().sort(recent)) {
    if (y > 243) page()
    p.setFont('helvetica', 'bold')
      .setTextColor(39, 77, 52)
      .setFontSize(10)
      .text(date(x.date) + '   /   ' + km(x.km) + '   /   ' + x.category, 17, y)
      .text(serviceCost(x) == null ? 'Kosten offen' : eur(serviceCost(x)).replace(/\u00a0/g, ' '), 193, y, {
        align: 'right',
      })
    y += 7
    for (const [i, t] of [
      x.name,
      [
        x.work,
        x.shop,
        x.hours != null ? fmt(x.hours, 2) + ' Std.' : '',
        x.material != null ? 'Material ' + eur(x.material) : '',
        x.labour != null ? 'Arbeit ' + eur(x.labour) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      used(x, d),
      x.note,
      d.docs
        .filter((t) => t.owner === x.id)
        .map((t) => t.name)
        .join(' · '),
    ].entries()) {
      if (!t) continue
      const font = () =>
        p
          .setFont('helvetica', i ? 'normal' : 'bold')
          .setFontSize(i ? 10 : 13)
          .setTextColor(33, 46, 39)
      font()
      for (const line of p.splitTextToSize(t, 174)) {
        if (y > 270) {
          page()
          font()
        }
        p.text(line, 17, y)
        y += i ? 5 : 6.5
      }
    }
    p.setDrawColor(206, 216, 210).line(17, y, 193, y)
    y += 10
  }
  download(p.output('blob'), 'Serviceheft-' + today() + '.pdf')
}
