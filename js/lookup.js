import { get } from './database.js'
import { clean } from './model.js'
import { $, pages, header, heading, search, date, row, empty, km } from './ui.js'

const sources = [
  ['parts','Teile','part','Component'],
  ['service','Serviceheft','service','Wrench'],
  ['docs','Fahrzeugakte','viewdoc','Folder'],
  ['guides','Werkstatthandbuch','guide','Notebook'],
  ['issues','Fehlerprotokoll','issue','ListChecks'],
  ['repairs','Geplante Reparaturen','repair','Wrench'],
  ['fluids','Betriebsstoffe','fluid','Droplet'],
  ['checks','Zustand & Rost','condition','Camera'],
  ['drawings','Explosionszeichnungen','drawing','Layers'],
  ['templates','Vorlagen','template','Copy'],
  ['plans','Wartungsplan','plan','CalendarClock'],
  ['costs','Kosten','costs','Wallet'],
  ['fuel','Tankbuch','fuel','Fuel'],
  ['events','Termine','event','CalendarDays'],
  ['records','Kilometerstände','record','Gauge'],
]
const normalize = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss')
const summary = x => [x.name, x.product, x.maker, x.article, x.num, x.grade, x.station].filter(Boolean).join(' ')
export function buildIndex(d) {
  const links = new Map()
  for (const [group] of sources)
    for (const x of d[group] || []) links.set(x.id, summary(x))
  for (const service of d.service)
    links.set(service.id, [service.name, ...(service.lines || []).map(summary),
      ...(service.parts || []).map(id=>links.get(id))].join(' '))
  const rows = []
  for (const [group, label, action, icon] of sources) {
    for (const x of d[group] || []) {
      const title = x.name || x.station || (group === 'fuel' ? 'Tankvorgang' : km(x.km))
      const sub = [x.date && date(x.date), x.category, x.num, x.article, x.status,
        x.shop === true && 'Einkaufsliste', x.km != null && km(x.km)].filter(Boolean).join(' · ')
      const index = [title, sub, label, ...Object.entries(x).filter(([k,v]) =>
        k !== 'id' && k !== 'file' && (typeof v === 'string' || typeof v === 'number')).map(([,v])=>v),
        ...[x.owner,x.related,x.guide,x.drawing,x.plan,x.issue,x.origin,x.linkedService,...(x.parts || []),...(x.jobs || [])].map(id=>links.get(id)),
        ...(x.lines || []).map(summary), ...(x.pins || []).map(summary)]
      rows.push({ label, action: action + ':' + x.id, icon, title, sub, text: normalize(index.join(' ')) })
    }
  }
  return rows
}
export function lookup(index, q) {
  const words = q.split(/\s+/).map(normalize).filter(Boolean)
  return words.length ? index.filter(r => words.every(w => r.text.includes(w))) : []
}
let query = ''
pages.lookup = () => header('Suche','Gesamte Garage','','garage') +
  search(query, 'z. B. Ölfilter, Fehlercode oder Teilenummer') + '<div id="results" aria-live="polite"></div>'
export function lookupSetup() {
  const input = $('#search'), index = buildIndex(get())
  function show() {
    query = input.value
    const hits = lookup(index,query)
    const groups = new Map()
    for (const r of hits) {
      if (!groups.has(r.label)) groups.set(r.label,[])
      groups.get(r.label).push(row(r.action,r.icon,r.title,r.sub))
    }
    $('#results').innerHTML = hits.length ? '<p>' + hits.length + ' Treffer</p>' +
      [...groups].map(([label,rows])=>heading(label) + '<div class="card">' + rows.join('') + '</div>').join('') :
      empty('Search',query.trim() ? 'Keine Treffer' : 'Was suchst du?',
        'Durchsucht auch gespeicherte PDF-Texte, Belege und Positionen aus Zeichnungen.')
  }
  let timer
  input.oninput = () => {
    clearTimeout(timer)
    timer = setTimeout(()=>{ if (input.isConnected) show() },120)
  }
  show()
  if (!query && !$('#sheet').open) input.focus()
}