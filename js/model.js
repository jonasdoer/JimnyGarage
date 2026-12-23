// Fachlogik ohne Browser-Abhängigkeiten
export const jobs = [
  'Motorölwechsel',
  'Ölfilter',
  'Luftfilter',
  'Kraftstofffilter',
  'Innenraumfilter (falls vorhanden)',
  'Schaltgetriebeöl',
  'Verteilergetriebeöl',
  'Vorderachsdifferenzialöl',
  'Hinterachsdifferenzialöl',
  'Kühlmittel',
  'Bremsflüssigkeit',
  'Zahnriemen',
  'Wasserpumpe',
  'Keilrippenriemen',
  'Bremsen',
  'Reifen',
  'Batterie',
  'Fahrwerk',
  'Korrosionsschutz',
  'Hauptuntersuchung',
  'Luftfilter prüfen',
  'Kraftstofffilter entwässern',
  'Verteilergetriebeöl prüfen',
  'Vorderachsdifferenzialöl prüfen',
  'Hinterachsdifferenzialöl prüfen',
  'Bremstrommeln und -backen prüfen',
  'Bremsleitungen prüfen',
  'Kupplung prüfen',
  'Abgasanlage prüfen',
  'Kraftstoffleitungen prüfen',
  'Tank prüfen',
  'Kardanwellen prüfen',
  'Lenkung prüfen',
  'Schlösser und Scharniere prüfen',
  'Felgen prüfen',
  'Servolenkung prüfen (falls vorhanden)',
]
// Suzuki 99501-81A20-01E, Abschnitt 0B. Prüfungen sind keine Wechsel.
export function standard(i) {
  const groups = [
    [15000, 12, [0, 1, 14, 15, 20, 34, 35]],
    [30000, 24, [9, 10, 17, 22, 23, 24, 25, 26, 27, 28, 29, 32, 33]],
    [45000, 36, [2, 3, 5, 30, 31]],
    [75000, 60, [11, 13]],
    [15000, null, [21]],
  ]
  const spec = groups.find((g) => g[2].includes(i))
  if (!spec) return {}
  const [everyKm, everyMonths] = spec
  const note =
    [
      'Ölwechsel',
      'Filter wechseln',
      'Wechsel',
      'Wechsel',
      null,
      'Wechsel',
      null,
      null,
      null,
      'Wechsel',
      'Wechsel',
      'Mit Spannrolle wechseln',
      null,
      'Nebenaggregateriemen wechseln',
      'Bremsscheiben und Beläge prüfen',
      'Verschleiß, Schäden und Radwechsel prüfen',
      null,
      'Befestigung, Schäden und Geräusche prüfen',
    ][i] ||
    ([22, 23, 24].includes(i)
      ? 'Füllstand und Dichtheit kontrollieren. Wiederkehrende Prüfung nach der Erstwartung.'
      : '')
  return {
    everyKm,
    everyMonths,
    note: [
      note,
      'Suzuki 99501-81A20-01E · ' +
        ([0, 1, 2, 3, 9, 11, 13, 20, 21, 28, 29, 30].includes(i) ? '0B-4' : '0B-5') +
        ' · normale Fahrbedingungen',
    ]
      .filter(Boolean)
      .join(' · '),
  }
}
export const cats = [
  'Motor',
  'Kraftstoffsystem',
  'Kühlsystem',
  'Abgasanlage',
  'Schaltgetriebe',
  'Verteilergetriebe',
  'Vorderachse',
  'Hinterachse',
  'Fahrwerk',
  'Bremsanlage',
  'Karosserie',
  'Elektrik',
  'Innenraum',
  'Zubehör',
]
export const expenses = [
  'Kraftstoff',
  'Wartung',
  'Reparaturen',
  'Ersatzteile',
  'Versicherung',
  'Kfz-Steuer',
  'TÜV',
  'Reifen',
  'Zubehör',
  'Umbauten',
  'Sonstige Kosten',
]
export const folders = [
  'Fahrzeugschein',
  'TÜV-Berichte',
  'Werkstattrechnungen',
  'Wartungsunterlagen',
  'Werkstatthandbücher',
  'Ersatzteilkataloge',
  'Bedienungsanleitungen',
  'Versicherung',
  'Tankbelege',
  'Fotos',
  'Notizen',
  'Vorher',
  'Nachher',
]
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16).padStart(8, '0')).join('')
export const today = () => {
  const t = new Date()
  return new Date(+t - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const okDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d)
export const days = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000)
export function plus(d, n) {
  const t = new Date(d + 'T12:00Z'),
    day = t.getUTCDate()
  t.setUTCDate(1)
  t.setUTCMonth(t.getUTCMonth() + n + 1)
  t.setUTCDate(0)
  t.setUTCDate(Math.min(day, t.getUTCDate()))
  return t.toISOString().slice(0, 10)
}
export const cents = (x) => Math.round((x + 1e-9) * 100)
export const sum = (list, f) => list.reduce((s, x) => s + f(x), 0)
export const total = (list) => sum(list, (x) => cents(x.cost || 0)) / 100
export const recent = (a, b) =>
  b.date.localeCompare(a.date) ||
  (b.time || '').localeCompare(a.time || '') ||
  (b.km || 0) - (a.km || 0) ||
  (b.updated || 0) - (a.updated || 0)
export function check(value, msg = 'Die Datei enthält ungültige Daten.') {
  if (!value) throw Error(msg)
}
export const clean = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s_.,/–-]+/g, '')
export const matches = (query, ...fields) => !query || fields.some((x) => clean(x).includes(clean(query)))
export function number(s, decimals = 2) {
  if (s == null || s === '') return null
  s = String(s).trim().replace(/\s/g, '')
  if (!decimals && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replaceAll('.', '')
  check(
    /^\d+([.,]\d+)?$/.test(s) &&
      (s.split(/[.,]/)[1] || '').length <= decimals &&
      Number(s.replace(',', '.')) < 1e9,
    'Bitte prüfe Zahl und Nachkommastellen.',
  )
  return Number(s.replace(',', '.'))
}
export const fluidJobs = ['m0','m5','m6','m7','m8','m9','m10']
export const optionalLists = ['templates','issues','repairs','guides','fluids','checks']
export function upgrade(d) {
  for (const key of optionalLists) d[key] ??= []
  return d
}
export const seed = () => ({
  version: 3,
  rev: 0,
  vehicle: {
    make: 'Suzuki',
    model: 'Jimny',
    series: 'JB53',
    year: '2010',
    type: '1.5 DDiS',
    engine: 'Renault K9K',
    power: '86',
    fuel: 'Diesel',
    gear: 'Schaltgetriebe',
    drive: 'Zuschaltbarer Allrad',
    oil: '5W-40',
    capacity: 40,
    vin: '',
    code: '',
  },
  settings: { theme: 'dark', warnKm: 1000, warnDays: 30, backupDays: 30, since: today() },
  manualKm: null,
  fuel: [],
  service: [],
  templates: [],
  issues: [],
  repairs: [],
  guides: [],
  fluids: [],
  checks: [],
  parts: [],
  records: [],
  costs: [],
  docs: [],
  events: [],
  drawings: [],
  plans: jobs.map((name, i) => ({
    name,
    id: 'm' + i,
    category: [
      'Motor',
      'Motor',
      'Motor',
      'Kraftstoffsystem',
      'Innenraum',
      'Schaltgetriebe',
      'Verteilergetriebe',
      'Vorderachse',
      'Hinterachse',
      'Kühlsystem',
      'Bremsanlage',
      'Motor',
      'Kühlsystem',
      'Motor',
      'Bremsanlage',
      'Fahrwerk',
      'Elektrik',
      'Fahrwerk',
      'Karosserie',
      'Prüfung',
      'Motor',
      'Kraftstoffsystem',
      'Verteilergetriebe',
      'Vorderachse',
      'Hinterachse',
      'Bremsanlage',
      'Bremsanlage',
      'Schaltgetriebe',
      'Abgasanlage',
      'Kraftstoffsystem',
      'Kraftstoffsystem',
      'Antrieb',
      'Fahrwerk',
      'Karosserie',
      'Fahrwerk',
      'Fahrwerk',
    ][i],
    ...standard(i),
  })),
})
export const maxLog = (d) =>
  [...d.fuel, ...d.service, ...d.parts, ...d.records].reduce((n, x) => Math.max(n, x.km ?? 0), 0)
export const odo = (d) => (d.manualKm == null && !maxLog(d) ? null : Math.max(d.manualKm || 0, maxLog(d)))
export function amounts({ l, price, cost, discount }) {
  const off = discount || 0
  check(
    [l, price, cost].filter((x) => x != null).length >= 2,
    'Zwei Angaben aus Liter, Preis und Betrag genügen.',
  )
  if (l == null) l = Math.round(((cost + off) / price) * 1000) / 1000
  if (price == null) price = Math.round(((cost + off) / l) * 1000) / 1000
  if (cost == null) cost = cents(l * price - off) / 100
  check(
    [l, price, cost].every((v) => v > 0 && v < 1e9),
    'Bitte prüfe Tankmenge, Preis und Betrag.',
  )
  return { l, price, cost }
}
export const inRange = ({ date }, r = {}) => (!r.from || date >= r.from) && (!r.to || date <= r.to)
export function fuelStats(d, r = {}) {
  const all = d.fuel.slice().sort((a, b) => a.km - b.km || -recent(a, b)),
    rows = all.filter((x) => inRange(x, r)),
    segments = []
  let start = null,
    litres = 0,
    money = 0
  for (const x of all) {
    if (start) {
      litres += x.l
      money += cents(x.cost)
    }
    if (!x.full) continue
    if (start && x.km > start.km && inRange(x, r)) {
      const dist = x.km - start.km
      segments.push({ id: x.id, date: x.date, startDate: start.date, startKm: start.km, endKm: x.km, dist, litres, money, avg: (litres * 100) / dist })
    }
    litres = money = 0
    start = x
  }
  const dist = sum(segments, (x) => x.dist),
    used = sum(segments, (x) => x.litres),
    volume = sum(rows, (x) => x.l),
    spent = total(rows),
    avg = dist ? (100 * used) / dist : null,
    perKm = dist ? sum(segments, (x) => x.money) / 100 / dist : null,
    values = segments.map((x) => x.avg)
  return {
    segments,
    rows,
    spent,
    dist,
    volume,
    avg,
    price: volume ? spent / volume : null,
    perKm,
    last: rows.at(-1),
    latest: values.at(-1),
    min: dist ? Math.min(...values) : null,
    max: dist ? Math.max(...values) : null,
    range: avg && d.vehicle.capacity ? (100 * d.vehicle.capacity) / avg : null,
  }
}
export function due(d, now = today()) {
  const list = d.service.slice().sort(recent),
    current = odo(d)
  return d.plans
    .map((p) => {
      const last = list.find((s) => s.jobs?.includes(p.id))
      const date = p.dueDate || (p.everyMonths && last ? plus(last.date, p.everyMonths) : null)
      const km = p.dueKm ?? (p.everyKm && last ? last.km + p.everyKm : null)
      const left = km == null || current == null ? null : km - current,
        time = date ? days(date, now) : null
      const level =
        left == null && time == null
          ? 'unknown'
          : (left != null && left <= 0) || (time != null && time <= 0)
            ? 'late'
            : (left != null && left <= d.settings.warnKm) || (time != null && time <= d.settings.warnDays)
              ? 'soon'
              : 'good'
      const fraction = Math.max(
        0,
        last && date && days(date, last.date) > 0 ? days(now, last.date) / days(date, last.date) : 0,
        last && left != null && km > last.km ? (current - last.km) / (km - last.km) : 0,
      )
      return {
        ...p,
        last,
        date,
        km,
        left,
        time,
        level,
        fraction: Math.min(1, fraction),
        priority: Math.min(
          left == null ? Infinity : left / Math.max(1, d.settings.warnKm),
          time == null ? Infinity : time / Math.max(1, d.settings.warnDays),
        ),
      }
    })
    .sort((a, b) => a.priority - b.priority)
}
export const unitPrice = (part) => part.price == null ? null :
  Number((part.price / (part.unit === 'l' ? part.pack || 1 : 1)).toFixed(4))
export const productName = (part) =>
  [part.name, part.maker, part.product, part.grade].filter(Boolean).join(' · ')
// Freeze the product description and price at the time of service.
export function fromPart(p, suggested = true) {
  return {
    part: p.id, name: productName(p), num: [p.num, p.article].filter(Boolean).join(' / '),
    unit: p.unit || 'Stk.', qty: suggested && p.unit !== 'l' ? 1 : null,
    price: suggested ? unitPrice(p) : null,
  }
}
export function linesFor(x, d) {
  if (x.lines) return x.lines.map((l) => ({ ...l }))
  // Old links do not prove a quantity or a price.
  return (x.parts || []).flatMap((id) => {
    const p = d.parts.find((part) => part.id === id)
    return p ? [fromPart(p, false)] : []
  })
}

// Alte Serviceeinträge vor Umbenennen oder Entfernen eines verknüpften Teils sichern.
export function preservePartHistory(data, id) {
  for (const service of data.service) {
    if (!service.lines && service.parts.includes(id)) service.lines = linesFor(service, data)
  }
}

export const serviceCost = (x) =>
  x.cost ??
  (x.material != null || x.labour != null ? total([{ cost: x.material }, { cost: x.labour }]) : null)
export function ledger(d) {
  return [
    ...d.fuel.map((x) => ({ ...x, source: 'fuel', category: 'Kraftstoff', name: x.station || 'Tanken' })),
    ...d.service
      .map((x) => ({ ...x, source: 'service', cost: serviceCost(x) }))
      .filter((x) => x.cost != null),
    ...d.costs.map((x) => ({ ...x, source: 'costs' })),
  ].sort(recent)
}
export function distances(d, r = {}) {
  const readings = [...d.records, ...d.fuel, ...d.service, ...d.parts.filter((x) => x.date && x.km != null)]
  if (odo(d) != null) readings.push({ date: today(), km: odo(d) })
  readings.sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km)
  let prev = null
  return readings.flatMap((x) => {
    const km = prev == null ? 0 : x.km - prev
    prev = Math.max(prev || 0, x.km)
    return km > 0 && inRange(x, r) ? [{ date: x.date, km }] : []
  })
}
export function tasks(d) {
  return [
    ...due(d).filter((x) => ['late', 'soon'].includes(x.level)),
    ...d.events
      .filter((x) => !x.done && days(x.date, today()) <= (x.warn ?? d.settings.warnDays))
      .map((x) => ({ ...x, event: true, level: x.date <= today() ? 'late' : 'soon' })),
  ]
}
export function applyService(d, x) {
  for (const p of d.plans.filter((p) => x.jobs.includes(p.id))) {
    const last = d.service.filter((s) => s.jobs.includes(p.id)).sort(recent)[0]
    if (!last || last.id === x.id || recent(x, last) <= 0) {
      delete p.dueKm
      delete p.dueDate
    }
  }
}
