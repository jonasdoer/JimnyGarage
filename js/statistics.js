import {
  today,
  plus,
  uid,
  fuelStats,
  ledger,
  inRange,
  distances,
  total,
  sum,
  expenses,
  check,
} from './model.js'
import { get, change, put, doc } from './database.js'
import {
  $,
  $$,
  h,
  row,
  modal,
  field,
  pair,
  btn,
  link,
  empty,
  header,
  choose,
  round,
  date,
  km,
  eur,
  fmt,
  actions,
  pages,
  getRow,
  delKey,
  dupe,
  download,
  uploads,
  heading,
  refresh,
  close,
  notify,
  segment,
  metric,
} from './ui.js'
import { insights, compareSetup } from './insights.js'
import { attached } from './documents.js'
let mode = 'all',
  month = today().slice(0, 7),
  year = today().slice(0, 4),
  from = year + '-01-01',
  to = today(),
  type = 'cons',
  group = 'month',
  filter = '',
  shape = 'bar'
const types = [
  ['cons', 'Verbrauch'],
  ['price', 'Dieselpreis'],
  ['money', 'Tankkosten'],
  ['km', 'Kilometer'],
  ['volume', 'Kraftstoffmenge'],
]
const palette = [
  '#b6d69b',
  '#e9aa47',
  '#78b6b0',
  '#b79ae0',
  '#f08772',
  '#8faade',
  '#78bed8',
  '#db779c',
  '#dae37c',
  '#9daaa6',
  '#7fab80',
]
const byPeriod = (rows, fn) => {
  const a = new Map()
  for (const x of rows) {
    const key = x.date.slice(0, group === 'year' ? 4 : 7)
    a.set(key, (a.get(key) || 0) + fn(x))
  }
  return [...a]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => [k.length === 4 ? k : k.split('-').reverse().join('.'), v])
}
export function chart(arr, unit, places, line = false) {
  if (!arr.length)
    return empty(
      'ChartSpline',
      'Noch keine Messwerte',
      'Sobald Daten im Zeitraum vorliegen, siehst du hier den Verlauf.',
    )
  const max = Math.max(...arr.map((x) => x[1]), 0.01),
    min = line ? Math.max(0, Math.min(...arr.map((x) => x[1])) * 0.9) : 0
  const w = Math.max(280, arr.length * 43),
    xp = (i) => (arr.length === 1 ? w / 2 : 24 + (i * (w - 48)) / Math.max(1, arr.length - 1)),
    yp = (v) => 148 - (119 * (v - min)) / (max - min || 1)
  const path = arr.map(([k, v], i) => (i ? 'L' : 'M') + xp(i) + ',' + yp(v)).join(' ')
  return (
    '<div class="graph"><div class="bar"><small id="dataLabel"></small><b id="dataValue"></b></div><div class="plot"><svg style="min-width:' +
    w +
    'px" viewBox="0 0 ' +
    w +
    ' 180"><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="currentColor" stop-opacity=".26"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
    [28, 68, 108, 148]
      .map(
        (y) =>
          '<path d="M0 ' +
          y +
          ' H' +
          w +
          '" stroke="currentColor" stroke-opacity=".14" stroke-dasharray="4 4"/>',
      )
      .join('') +
    (line
      ? '<path d="' +
        path +
        ' V148 H24 Z" fill="url(#fade)"/><path d="' +
        path +
        '" stroke="currentColor" stroke-linejoin="round" stroke-width="2.5" fill="none"/>'
      : '') +
    arr
      .map(
        ([k, v], i) =>
          '<g role="button" tabindex="0" data-i="' +
          i +
          '" data-key="' +
          h(k) +
          '" data-value="' +
          fmt(v, places) +
          ' ' +
          unit +
          '" aria-label="' +
          h(k) +
          ' ' +
          fmt(v, places) +
          ' ' +
          unit +
          '">' +
          (line
            ? '<circle cx="' + xp(i) + '" cy="' + yp(v) + '" r="5"/>'
            : '<rect x="' +
              (xp(i) - 13) +
              '" y="' +
              yp(v) +
              '" width="26" height="' +
              Math.max(1, 148 - yp(v)) +
              '" rx="5"/>') +
          '<text x="' +
          xp(i) +
          '" y="170" font-size="10" text-anchor="middle">' +
          h(k.length > 7 ? k.slice(0, 5) : k.length === 7 ? k.slice(0, 3) + k.slice(-2) : k) +
          '</text><rect x="' +
          (xp(i) - 21) +
          '" width="42" height="180" fill="transparent"/></g>',
      )
      .join('') +
    '</svg></div></div>'
  )
}
function range() {
  if (mode === 'month') return { from: month + '-01', to: month + '-31' }
  if (mode === 'year') return { from: year + '-01-01', to: year + '-12-31' }
  return mode === 'custom' ? { from, to } : {}
}
actions.period = (v) => {
  mode = v
  refresh()
}
actions.group = (v) => {
  group = v
  refresh()
}
function controls(d) {
  const years = [
    ...new Set([
      year,
      today().slice(0, 4),
      ...ledger(d)
        .concat(d.records, d.service)
        .map((x) => x.date.slice(0, 4)),
    ]),
  ]
    .sort()
    .reverse()
  return (
    segment(
      [
        ['all', 'Gesamt'],
        ['month', 'Monat'],
        ['year', 'Jahr'],
        ['custom', 'Zeitraum'],
      ],
      mode,
      'period',
    ) +
    (mode === 'month'
      ? field('month', 'Monat', month, 'month')
      : mode === 'year'
        ? choose('year', years, year)
        : mode === 'custom'
          ? pair(field('from', 'Von', from, 'date'), field('to', 'Bis', to, 'date'))
          : '') +
    (mode === 'custom' && from > to ? '<p class="notice">Beginn liegt nach dem Ende.</p>' : '')
  )
}
const grouping = () =>
  segment(
    [
      ['month', 'Monatsvergleich'],
      ['year', 'Jahresvergleich'],
    ],
    group,
    'group',
  )
pages.stats = () => {
  const d = get(),
    r = range(),
    s = fuelStats(d, r),
    dist = distances(d, r),
    a = {
      cons: [s.segments.map((x) => [date(x.date), x.avg]), 'l/100 km', 2, true],
      price: [s.rows.map((x) => [date(x.date), x.price]), '€/l', 3, true],
      money: [byPeriod(s.rows, (x) => x.cost), '€', 2],
      km: [byPeriod(dist, (x) => x.km), 'km', 0],
      volume: [byPeriod(s.rows, (x) => x.l), 'l', 2],
    }
  return (
    header('Statistiken', 'Tankbuch und Fahrleistung', round('go:costs', 'Wallet', 'Kosten'), 'more') +
    controls(d) +
    '<div class="columns"><section><div class="card pad">' +
    choose('chartType', types, type) +
    (!a[type][3] ? grouping() : '') +
    chart(...a[type]) +
    '</div>' +
    '<p>Verbrauch und Kraftstoffkosten je km beziehen sich auf abgeschlossene Volltankabschnitte. Der letzte Tanktag bestimmt den Zeitraum. Fahrstrecken zählen zum Tag der nächsten Ablesung.</p></section><section><div class="grid">' +
    [
      ['Ø Verbrauch', s.avg, 2, 'l/100 km'],
      ['Zuletzt', s.latest, 2, 'l/100 km'],
      ['Minimum', s.min, 2, 'l/100 km'],
      ['Maximum', s.max, 2, 'l/100 km'],
      ['Getankt', s.volume, 2, 'l'],
      ['Ø Literpreis', s.price, 3, '€/l'],
      ['Je Kilometer', s.perKm, 3, '€'],
      ['Je 100 km', s.perKm == null ? null : 100 * s.perKm, 2, '€'],
      ['Tankkosten', s.spent, 2, '€'],
      ['Reichweite ≈', s.range, 0, 'km'],
      ['Ausgewertet', s.dist, 0, 'km'],
      ['Fahrstrecke', sum(dist, (x) => x.km), 0, 'km'],
    ]
      .map(([k, v, n, u]) => metric(k, fmt(v, n), u))
      .join('') +
    '</div>' +
    (!d.vehicle.capacity
      ? link('vehicle', 'Tankkapazität für Reichweite ergänzen')
      : '<p>Reichweite pro vollem Tank beim gewählten Durchschnitt.</p>') +
    '</section></div>' + insights(d, s)
  )
}
function ring(rows) {
  const data = expenses
    .map((c, i) => [c, total(rows.filter((x) => x.category === c)), palette[i]])
    .filter((x) => x[1] > 0)
  if (!data.length) return ''
  const sum = total(rows)
  let last = 0
  const gradient = data
    .map(([c, v, color]) => {
      const a = last
      last += (v / sum) * 100
      return color + ' ' + a + '% ' + last + '%'
    })
    .join(',')
  return (
    '<div class="card pad"><div class="ring" style="background:conic-gradient(' +
    gradient +
    ')"><div><small>Kosten</small><b>' +
    eur(sum) +
    '</b></div></div>' +
    data
      .map(
        ([c, v, color]) =>
          '<button class="legend" data-a="costCat:' +
          c +
          '"><i style="background:' +
          color +
          '"></i><span>' +
          h(c) +
          '</span><b>' +
          eur(v) +
          '</b></button>',
      )
      .join('') +
    '</div>'
  )
}
actions.shape = (v) => {
  shape = v
  refresh()
}
actions.costCat = (c) => {
  filter = c || ''
  refresh()
}
pages.costs = () => {
  const d = get(),
    r = range(),
    all = ledger(d).filter((x) => inRange(x, r)),
    rows = all.filter((x) => !filter || x.category === filter),
    amount = total(rows),
    dist = sum(distances(d, r), (x) => x.km)
  return (
    header('Kosten', 'Erfasste Ausgaben', round('costs', 'Plus', 'Ausgabe hinzufügen', 'accent'), 'more') +
    controls(d) +
    choose('costFilter', [['', 'Alle Kategorien'], ...expenses], filter) +
    '<div class="columns"><section><div class="grid">' +
    metric('Summe', fmt(amount, 2), '€', 'Wallet') +
    metric('Strecke', fmt(dist), 'km', 'Route') +
    metric('Je Kilometer', fmt(dist ? amount / dist : null, 3), '€') +
    metric('Je 100 km', fmt(dist ? (amount * 100) / dist : null, 2), '€') +
    '</div>' +
    '<div class="card pad">' +
    choose(
      'shape',
      [
        ['bar', 'Balkendiagramm'],
        ['line', 'Liniendiagramm'],
      ],
      shape,
    ) +
    grouping() +
    chart(
      byPeriod(rows, (x) => x.cost),
      '€',
      2,
      shape === 'line',
    ) +
    '</div><p>Nur erfasste Beträge. Die Strecke beruht auf protokollierten Kilometerständen, zugeordnet zum jeweiligen Ablesetag.</p></section><section>' +
    heading('Kosten je Kategorie', filter ? link('costCat', 'Alle') : '') +
    ring(all) +
    heading(filter || 'Buchungen') +
    '<div class="card">' +
    (rows
      .map((x) =>
        row(
          x.source + ':' + x.id,
          x.source === 'fuel' ? 'Fuel' : x.source === 'service' ? 'Wrench' : 'Receipt',
          x.name,
          date(x.date) + ' · ' + x.category,
          eur(x.cost),
        ),
      )
      .join('') || empty('Wallet', 'Keine Buchungen', 'Tankbuch und Serviceheft zählen automatisch mit.')) +
    '</div></section></div>'
  )
}
actions.costs = (id) => {
  const x = getRow('costs', id) || { id: uid(), date: today(), category: filter || 'Sonstige Kosten' }
  modal(
    'Ausgabe',
    '<p>Tank- und Werkstattbelege aus der Historie sind bereits enthalten.</p>' +
      field('name', 'Bezeichnung', x.name, 'text', 'required') +
      field('category', 'Kategorie', x.category, expenses) +
      pair(
        field('date', 'Datum', x.date, 'date', 'required'),
        field('cost', 'Betrag (€)', x.cost, 'n2', 'required'),
      ) +
      field('note', 'Notiz', x.note, 'area') +
      attached(x.id) +
      uploads('bills', 'Rechnung hinzufügen'),
    async (v, f) => {
      if (!dupe(ledger(get()), x, (y) => y.date === v.date && y.cost === v.cost)) return false
      const files = new Map()
      await change((d) => {
        put(d, 'costs', { ...x, ...v })
        for (const b of f.bills.files) doc(d, files, b, 'Werkstattrechnungen', x.id, v.date)
      }, files)
    },
    'Speichern',
    delKey('costs', id),
  )
}
export function statsSetup() {
  if ($('#compareRepair')) compareSetup(get(), fuelStats(get(), range()).segments)
  for (const [sel, fn] of Object.entries({
    '[name=month]': (s) => (month = s),
    '#year': (s) => (year = s),
    '[name=from]': (s) => (from = s),
    '[name=to]': (s) => (to = s),
    '#chartType': (s) => (type = s),
    '#shape': (s) => (shape = s),
    '#costFilter': (s) => (filter = s),
  })) {
    const el = $(sel)
    if (el)
      el.onchange = (e) => {
        if (!e.target.value && sel !== '#costFilter') return
        fn(e.target.value)
        refresh()
      }
  }
  const points = $$('[data-i]')
  if (!points.length) return
  for (const el of points) {
    el.onclick =
      el.onpointerenter =
      el.onfocus =
        () => {
          points.forEach((p) => p.classList.remove('selected'))
          el.classList.add('selected')
          $('#dataLabel').textContent = el.dataset.key
          $('#dataValue').textContent = el.dataset.value
        }
    el.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') el.onclick()
    }
  }
  points.at(-1).onclick()
  $('.plot').scrollLeft = $('.plot').scrollWidth
}
