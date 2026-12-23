import { recent, sum, days, clean } from './model.js'
import { $, date, fmt, metric, heading, field, h, km } from './ui.js'

export function consumption(rows) {
  const dist = sum(rows, x => x.dist)
  return dist ? 100 * sum(rows, x => x.litres) / dist : null
}
export function splitService(segments, s) {
  const before = segments.filter(x => x.endKm <= s.km && x.date <= s.date).slice(-5)
  const after = segments.filter(x => x.startKm >= s.km && x.startDate >= s.date).slice(0, 5)
  return { before, after }
}
export function evaluateFuel({rows, segments}) {
  const stations = new Map()
  const diesel = rows.filter(x => /diesel|^b7$|^b10$/i.test(x.kind || ''))
  for (const x of diesel) {
    if (!x.station?.trim()) continue
    const name = [x.station, x.address, x.city].filter(Boolean).join(' · ')
    const id = clean(name)
    if (!stations.has(id)) stations.set(id, { name, cost: 0, l: 0, count: 0 })
    const st = stations.get(id)
    st.cost += x.cost
    st.l += x.l
    st.count++
  }
  const ranked = [...stations.values()].map(s => ({ ...s, price: s.cost / s.l }))
    .sort((a,b) => a.price - b.price)
  const seasonal = months => consumption(segments.filter(x => months.includes(+x.date.slice(5,7))))
  const dated = rows.slice().sort(recent)
  const span = dated.length ? days(dated[0].date, dated.at(-1).date) : 0
  return {
    ranked, summer: seasonal([6,7,8]), winter: seasonal([12,1,2]),
    last: consumption(segments.slice(-5)),
    diesel: diesel.length ? sum(diesel, x => x.cost) / sum(diesel, x => x.l) : null,
    annual: span >= 30 ? sum(dated.slice(0,-1), x => x.cost) * 365 / span : null,
    span,
  }
}
export function insights(d, s) {
  const stats = evaluateFuel(s)
  const m = (name, n, unit = 'l/100 km', places = 2) => metric(name, fmt(n, places), unit)
  const stations = stats.ranked
  const station = (label,x) => '<div class="statusline"><div class="grow"><small>' + label +
    ' · ' + x.count + (x.count === 1 ? ' Tankstopp' : ' Tankstopps') + '</small><b>' + h(x.name) + '</b></div><strong>' +
    fmt(x.price,3) + ' €/l</strong></div>'
  return '<div class="columns"><section>' + heading('Tankvergleich') +
    '<div class="grid">' + m('Ø letzte 5 Abschnitte',stats.last) +
    m('Ø Diesel',stats.diesel,'€/l',3) + m('Sommer · Jun–Aug',stats.summer) +
    m('Winter · Dez–Feb',stats.winter) + '</div>' +
    '<p>Bis zu fünf abgeschlossene Volltankabschnitte. Der letzte Tanktag bestimmt die Jahreszeit. Teilmengen zählen mit.</p>' +
    m('Hochrechnung pro Jahr',stats.annual,'€',0) +
    '<p>' + (stats.annual == null ? 'Mindestens 30 Tage zwischen Tankstopps erforderlich.' :
      'Basis sind die Ausgaben über ' + stats.span + ' Tage ab dem ersten Tankstopp, ohne die erste Füllung.') +
    '</p></section><section>' + heading('Diesel nach Tankstelle') +
    (stations.length ? '<div class="card">' +
      station(stations.length === 1 ? 'Einzige Tankstelle' : 'Günstigste',stations[0]) +
      (stations.length > 1 ? station('Teuerste',stations.at(-1)) : '') +
      '</div><p>Bezahlter Preis je Liter aus deinen Tankbelegen im gewählten Zeitraum.</p>' :
      '<p>Für den Vergleich eine Tankstelle beim Dieseltanken eintragen.</p>') +
    heading('Verbrauch vor und nach dem Service') +
    (d.service.length ? field('compareRepair','Wartung oder Reparatur',d.service.slice().sort(recent)[0].id,
      d.service.slice().sort(recent).map(x => [x.id,date(x.date) + ' · ' + x.name + ' · ' + km(x.km)]),
      'id="compareRepair"') + '<div id="comparison" aria-live="polite"></div>' +
      '<p>Je bis zu fünf vollständige Abschnitte im gewählten Zeitraum. Ein Tankabschnitt, in dem die Reparatur lag, wird übersprungen. Auch Fahrweise und Wetter beeinflussen den Verbrauch.</p>' :
      '<p>Für den Vergleich zuerst einen Service eintragen.</p>') + '</section></div>'
}
export function compareSetup(d, segments) {
  const select = $('#compareRepair')
  select.onchange = () => {
    const {before,after} = splitService(segments,d.service.find(s => s.id === select.value))
    const result = (label,rows) => metric(label + ' (' + rows.length + ')',fmt(consumption(rows),2),'l/100 km')
    const delta = consumption(after) - consumption(before)
    $('#comparison').innerHTML = '<div class="grid">' + result('Vorher',before) + result('Nachher',after) +
      '</div><p>' + (before.length && after.length ? 'Differenz ' + (delta > 0 ? '+' : '') +
        fmt(delta,2) + ' l/100 km' : 'Für den Vergleich fehlt mindestens ein vollständiger Abschnitt.') + '</p>'
  }
  select.onchange()
}
