import {
  cats,
  due,
  tasks,
  check,
  applyService,
  expenses,
  today,
  uid,
  recent,
  serviceCost,
  days,
  matches,
} from './model.js'
import { change, doc, get, put } from './database.js'
import {
  $,
  $$,
  h,
  icon,
  row,
  modal,
  field,
  pair,
  tick,
  btn,
  link,
  empty,
  header,
  choose,
  search,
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
  tag,
  go,
} from './ui.js'
import { fromPart, linesFor, materialEditor, materialPanel, lineText } from './materials.js'
import { values, run } from './ui.js'
import { attached } from './documents.js'
let tab = 'plan',
  q = '',
  category = ''
export const status = { late: 'Fällig', soon: 'Demnächst', good: 'Aktuell', unknown: 'Ungeklärt' }
export const deadline = (p) =>
  [p.km != null ? km(p.km) : '', p.date ? date(p.date) : ''].filter(Boolean).join(' · ') ||
  (!p.everyKm && !p.everyMonths
    ? 'Intervall ungeklärt'
    : [p.everyKm ? km(p.everyKm) : '', p.everyMonths ? p.everyMonths + ' Monate' : '']
        .filter(Boolean)
        .join(' / ') + ' · Historie fehlt')
export const remaining = (p) =>
  [
    p.left != null ? (p.left < 0 ? km(-p.left) + ' darüber' : km(p.left) + ' übrig') : '',
    p.time != null
      ? p.time === 0
        ? 'heute'
        : p.time < 0
          ? 'seit ' + -p.time + ' Tagen'
          : 'in ' + p.time + ' Tagen'
      : '',
  ]
    .filter(Boolean)
    .join(' · ')
export const planRow = (p) =>
  `<button class="job ${p.level}" data-a="${p.event ? 'event' : 'plan'}:${p.id}"><span class="grow"><b>${h(p.name)}</b><small>${h(deadline(p))}</small>${remaining(p) ? '<small>' + h(remaining(p)) + '</small>' : ''}</span>${tag(p.event ? 'Termin' : p.level === 'late' && (p.time < 0 || p.left < 0) ? 'Überfällig' : status[p.level], p.level)}${p.last && p.level !== 'unknown' ? '<span class="track"><i style="width:' + p.fraction * 100 + '%"></i></span>' : ''}</button>`
export const serviceRow = (x) =>
  row(
    'service:' + x.id,
    x.category === 'Umbauten' ? 'Hammer' : 'Wrench',
    x.name,
    date(x.date) + ' · ' + km(x.km),
    serviceCost(x) == null ? '' : eur(serviceCost(x)),
  )
actions.serviceTab = (v) => {
  tab = v
  q = category = ''
  refresh()
}
pages.service = () =>
  header('Service', 'Wartung und Reparatur', round('service', 'Plus', 'Wartung eintragen', 'accent')) +
  segment(
    [
      ['plan', 'Wartungsplan'],
      ['history', 'Serviceheft'],
      ['templates', 'Vorlagen'],
    ],
    tab,
    'serviceTab',
  ) +
  '<div class="bar">' +
  (tab === 'templates'
    ? btn('template', 'Neue Vorlage', 'Plus', 'btn primary grow')
    : btn('service', 'Wartung eintragen', 'Plus', 'btn primary grow')) +
  (tab === 'plan'
    ? round('plan', 'ListPlus', 'Neue Wartungsposition')
    : tab === 'history' ? round('pdf', 'FileDown', 'PDF-Serviceheft') : '') +
  '</div>' +
  search(q, 'Arbeit oder Ersatzteil suchen') +
  choose(
    'cat',
    [
      ['', 'Alle Kategorien'],
      ...new Set((tab === 'plan' ? get().plans : tab === 'templates' ? get().templates : get().service).map((x) => x.category)),
    ],
    category,
  ) +
  '<div id="serviceRows"></div>'
export function serviceList() {
  function draw() {
    const d = get(),
      items = tab === 'plan' ? due(d) : tab === 'templates' ? d.templates : d.service.slice().sort(recent)
    const rows = items.filter(
      (x) =>
        (!category || category === x.category) &&
        matches(
          q,
          x.name,
          x.note,
          x.used,
          ...(x.lines || []).map(lineText),
          x.last?.name,
          ...(x.parts || []).flatMap((id) => {
            const y = getRow('parts', id)
            return [y?.num, y?.name]
          }),
        ),
    )
    if (tab === 'templates') {
      $('#serviceRows').innerHTML = heading('Wartungsvorlagen') +
        (rows.length ? '<div class="card">' + rows.map(x =>
          '<div class="partline">' +
          row('startTemplate:' + x.id, 'Wrench', x.name,
            [...(x.lines || []).map(l => l.name), x.used].filter(Boolean).join(' · ') || x.category) +
          round('template:' + x.id, 'Pencil', 'Vorlage bearbeiten · ' + x.name) +
          '</div>').join('') + '</div><p>Tippe auf eine Vorlage, um die Wartung einzutragen.</p>' :
          empty('Layers', d.templates.length ? 'Keine passenden Vorlagen' : 'Deine erste Vorlage',
            'Speichere wiederkehrende Arbeiten mit ihren Materialien, zum Beispiel einen Ölwechsel.'))
      return
    }
    $('#serviceRows').innerHTML =
      (tab === 'plan'
        ? '<p>Normale Fahrbedingungen · ' +
          h(d.vehicle.gear) +
          '. Tippe auf eine Position, um das Intervall oder eine feste Fälligkeit einzutragen.</p>'
        : '') +
      (rows.length
        ? '<div class="' +
          (tab === 'plan' ? 'card' : 'timeline') +
          '">' +
          rows.map(tab === 'plan' ? planRow : serviceRow).join('') +
          '</div>'
        : empty('Wrench', 'Keine passenden Einträge'))
  }
  draw()
  $('#cat').onchange = (e) => {
    category = e.target.value
    draw()
  }
  $('#search').oninput = (e) => {
    q = e.target.value
    draw()
  }
}
const jobLink = (id) => 'service::' + id
actions.plan = (id) => {
  const d = get(),
    p = due(d).find((x) => x.id === id) || { id: uid(), category: 'Motor' }
  const methods = [...new Set([...cats, 'Antrieb', 'Prüfung', 'Sonstiges', p.category])]
  modal(
    id ? p.name : 'Wartungsposition',
    (id
      ? '<div class="card">' +
        planRow(p)
          .replace('<button', '<div')
          .replace('</button>', '</div>')
          .replace('data-a="plan:' + id + '"', '') +
        (p.last ? serviceRow(p.last) : '') +
        '</div><div class="bar">' +
        btn(jobLink(id), 'Durchgeführt', 'Check', 'btn grow') +
        (p.date ? round('ical:plans:' + id, 'CalendarPlus', 'Kalenderexport') : '') +
        '</div>'
      : '') +
      field('name', 'Bezeichnung', p.name, 'text', 'required') +
      field('category', 'Kategorie', p.category, methods) +
      heading('Intervall') +
      pair(
        field('everyKm', 'Kilometer', p.everyKm, 'n0'),
        field('everyMonths', 'Monate', p.everyMonths, 'n0'),
      ) +
      '<small>Leer bedeutet ungeklärt. Es zählt die zuerst erreichte Grenze.</small>' +
      heading('Einmalige Vorgabe') +
      field('dueDate', 'Nächster Termin', p.dueDate, 'date') +
      field('dueKm', 'Fällig bei km', p.dueKm, 'n0') +
      '<small>Die Vorgabe ersetzt den entsprechenden Intervallwert bis zur nächsten Durchführung.</small>' +
      field('note', 'Quelle und Hinweise', p.note, 'area'),
    async (v) => {
      check(
        (v.everyMonths || 0) <= 1200 && v.everyMonths !== 0 && v.everyKm !== 0,
        'Intervall positiv angeben oder leer lassen.',
      )
      if (
        (v.everyKm !== (p.everyKm ?? null) || v.everyMonths !== (p.everyMonths ?? null)) &&
        v.note?.includes('Suzuki 99501')
      )
        v.note = 'Eigene Angabe'
      const y = { id: p.id, ...v }
      if (!dupe(d.plans, y, (z) => z.name.toLowerCase() === y.name.toLowerCase())) return false
      await change((data) => put(data, 'plans', y))
    },
    'Plan speichern',
    id && !/^m\d+$/.test(id) ? delKey('plans', id) : '',
  )
}
const serviceCats = ['Wartung', 'Reparaturen', 'Umbauten', 'TÜV', 'Reifen', 'Ersatzteile', 'Zubehör']
actions.template = (id) => editService({ id, template: true })
actions.service = (id, job, part) => editService({ id, job, part })
actions.startTemplate = (id) => editService({ source: getRow('templates', id) })
actions.repeat = (id) => editService({ source: getRow('service', id) })

actions.fromWorkshop = (source) => editService({ source, origin: source.id })
function editService({ id, job, part, template = false, source, origin }) {
  const d = get(), p = getRow('plans', job), product = getRow('parts', part)
  const x = (id && getRow(template ? 'templates' : 'service', id)) || {
    id: uid(), date: today(), ...(origin ? {origin, note: source.note} : {}), category: source?.category || (job === 'm19' ? 'TÜV' : 'Wartung'),
    jobs: source?.jobs || (job ? [job] : []),
    name: source?.name || p?.name || '',
    used: source?.used || '', work: source?.work, shop: source?.shop,
    lines: source ? linesFor(source, d) : product ? [fromPart(product)] : [],
  }
  const f = modal(
    template ? (id ? 'Vorlage bearbeiten' : 'Neue Wartungsvorlage') :
      id ? 'Serviceeintrag' : origin ? 'Reparatur abschließen' : source?.date ? 'Wartung wiederholen' : 'Service eintragen',
    (template ? '<p>Erst die durchgeführte Wartung zählt für Kosten und Fälligkeiten.</p>' :
      id ? btn('repeat:' + id, 'Wartung wiederholen', 'RefreshCw', 'btn wide') :
      origin ? '<p>Erst beim Speichern wird der Vorgang abgeschlossen. Bitte tatsächliche Kosten und Kilometerstand eintragen.</p>' :
      source ? '<p>Material und Preise übernommen. Bitte vor dem Speichern prüfen.</p>' : '') +
    field('name', 'Arbeit', x.name, 'text', 'required list="jobs" placeholder="z. B. Motorölwechsel"') +
      '<datalist id="jobs">' +
      d.plans.map((y) => '<option value="' + h(y.name) + '">').join('') +
      '</datalist>' +
      (template ? '' : pair(
        field('date', 'Datum', x.date, 'date', 'required'),
        field('km', 'Kilometerstand', x.km, 'n0', 'required'),
      )) +
      field('category', 'Kategorie', x.category, serviceCats) +
      '<details id="jobsBox"><summary>' + (template ? 'Arbeiten im Wartungsplan' : 'Wartungsplan aktualisieren') +
      ' <span id="jobCount"></span></summary>' +
      d.plans.map((y) => tick('jobs', y.name, x.jobs.includes(y.id), y.id)).join('') +
      '</details>' +
      '<div id="intervals"></div>' +
      materialPanel() +
      field('used', 'Weitere Teile / Materialien', x.used) +
      (template ? '' : '<button type="button" class="btn wide saveTemplate">' +
        icon('Layers') + 'Als Vorlage speichern</button>') +
      field('work', 'Durchführung', x.work, ['Nicht angegeben', 'Eigenleistung', 'Werkstatt']) +
      field('shop', 'Werkstatt oder Person', x.shop) +
      (template ? '' :
        pair(field('hours', 'Stunden', x.hours, 'n2'), field('labour', 'Arbeit (€)', x.labour, 'n2')) +
        pair(field('material', 'Material pauschal (€)', x.autoMaterial ? null : x.material, 'n2'),
          field('cost', 'Gesamtbetrag (€)', x.cost, 'n2')) +
        '<small>Eine Materialpauschale ersetzt die Materialsumme. Ein Gesamtbetrag ersetzt Arbeit und Material.</small>' +
        '<div class="bar"><b>Gesamtkosten</b><strong class="gross"></strong></div>' +
        field('note', 'Notizen', x.note, 'area') +
        (getRow('repairs',x.origin) ? row('repair:'+x.origin,'Wrench','Reparaturplanung öffnen') :
          getRow('issues',x.origin) ? row('issue:'+x.origin,'ListChecks','Fehlerprotokoll öffnen') : '') +
        attached(x.id) +
        uploads('bills', 'Rechnungen und Belege') +
        pair(uploads('before', 'Vorher'), uploads('after', 'Nachher')) +
        uploads('photos', 'Weitere Fotos')),
    async (v, form) => {
      if (template) return saveTemplate(v, x.id)
      // Nur eine bestätigte Buchung darf den Werkstattvorgang abschließen.
      check(v.km != null, 'Bitte den Kilometerstand eingeben.')
      const { lines, parts, sum } = readMaterials()
      const y = { ...x, ...v, jobs: selected(), lines, parts,
        autoMaterial: v.material == null, material: v.material ?? sum,
      }
      if (!dupe(d.service, y, (z) => z.date === y.date && z.km === y.km && z.name === y.name)) return false
      if (serviceCost(y) > 0 && !dupe(d.costs, y, (z) => z.date === y.date && z.cost === serviceCost(y)))
        return false
      check(
        (v.everyMonths || 0) <= 1200 && v.everyMonths !== 0 && v.everyKm !== 0,
        'Bitte ein positives Intervall eintragen oder leer lassen.',
      )
      const files = new Map()
      await change((data) => {
        if (!y.jobs.length) {
          const same = data.plans.find((t) => t.name.toLowerCase() === y.name.toLowerCase())
          if (same) y.jobs = [same.id]
          else if (v.everyKm || v.everyMonths) {
            const plan = { name: y.name, category: 'Sonstiges', id: uid() }
            put(data, 'plans', plan)
            y.jobs = [plan.id]
          }
        }
        if (y.jobs.length === 1 && 'everyKm' in v) {
          const plan = data.plans.find((t) => t.id === y.jobs[0])
          if (
            (v.everyKm !== (plan.everyKm ?? null) || v.everyMonths !== (plan.everyMonths ?? null)) &&
            plan.note?.includes('Suzuki 99501')
          )
            plan.note = 'Eigene Angabe'
          Object.assign(plan, { everyKm: v.everyKm, everyMonths: v.everyMonths })
        }
        delete y.everyKm
        delete y.everyMonths
        if (!id || y.date !== x.date || y.km !== x.km) applyService(data, y)
        else applyService(data, { ...y, jobs: y.jobs.filter((k) => !x.jobs.includes(k)) })
        if (origin) {
          const repair = data.repairs.find(r => r.id === origin)
          const issue = data.issues.find(i => i.id === (repair?.issue || origin))
          check(repair || issue, 'Der Vorgang fehlt.')
          for (const item of [repair, issue].filter(Boolean)) {
            if (item === issue && repair && item.linkedService) continue
            check(!item.linkedService, 'Der Vorgang ist schon im Serviceheft.')
            item.status = item === repair ? 'Erledigt' : 'Behoben'
            item.linkedService = y.id
            item.updated = Date.now()
          }
        }
        put(data, 'service', y)
        for (const [key, folder] of [
          ['bills', 'Werkstattrechnungen'],
          ['before', 'Vorher'],
          ['after', 'Nachher'],
          ['photos', 'Fotos'],
        ])
          for (const file of form.elements.namedItem(key).files) doc(data, files, file, folder, y.id, y.date)
      }, files)
    },
    template ? 'Vorlage speichern' : 'Speichern',
    delKey(template ? 'templates' : 'service', id),
  )
  const readMaterials = materialEditor(f, linesFor(x, d), !!id && !template)
  const selected = () => [...f.querySelectorAll('input[name=jobs]:checked')].map((e) => e.value)
  async function saveTemplate(v, key) {
    check(v.name, 'Bitte zuerst eine Arbeit angeben.')
    const { lines, parts } = readMaterials()
    const item = { id: key, name: v.name, category: v.category,
      jobs: selected(), work: v.work, shop: v.shop, used: v.used, lines, parts }
    if (!dupe(get().templates, item, t => t.name.toLowerCase() === item.name.toLowerCase())) return false
    await change(data => put(data, 'templates', item))
  }
  if (!template) {
    const saveButton = $('.saveTemplate', f)
    saveButton.onclick = () => run(async () => {
      saveButton.disabled = true
      try {
        if (await saveTemplate(values(f), uid()) === false) return
        refresh()
        notify('Vorlage gespeichert. Serviceeintrag bleibt offen.')
      } finally { saveButton.disabled = false }
    })
  }
  function show() {
    const ids = selected(),
      plan = getRow('plans', ids[0])
    $('#jobCount').textContent = ids.length ? ' · ' + ids.length : ''
    if (template) return
    $('#intervals').innerHTML =
      ids.length <= 1
        ? '<details><summary>Intervall' +
          (plan ? ' · ' + h(plan.name) : '') +
          '</summary>' +
          pair(
            field('everyKm', 'Kilometer', plan?.everyKm, 'n0'),
            field('everyMonths', 'Monate', plan?.everyMonths, 'n0'),
          ) +
          '<small>Ändert die zugehörige Position im Wartungsplan.</small></details>'
        : '<small>Die Intervalle der ausgewählten Positionen gelten jeweils separat.</small>'
  }
  $('#jobsBox').onchange = show
  f.elements.namedItem('name').onchange = (e) => {
    const y = d.plans.find((p) => p.name.toLowerCase() === e.target.value.trim().toLowerCase())
    if (y && !selected().length) {
      $('input[value="' + y.id + '"]', f).checked = true
      show()
    }
  }
  show()
}
pages.reminders = () => {
  const d = get(),
    dueJobs = due(d).filter((p) => p.date || p.km != null)
  return (
    header(
      'Erinnerungen',
      'Hinweise beim Öffnen',
      round('event', 'Plus', 'Termin hinzufügen', 'accent'),
      'more',
    ) +
    (d.settings.backupDays > 0 &&
    days(today(), d.settings.lastBackup || d.settings.since) >= d.settings.backupDays
      ? row('go:data', 'HardDriveDownload', 'Sicherung empfohlen')
      : '') +
    heading('Termine', link('event', 'Neu')) +
    '<div class="card">' +
    (d.events
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) =>
        row(
          'event:' + x.id,
          x.done ? 'CircleCheck' : 'CalendarDays',
          x.name,
          date(x.date),
          x.done ? 'Erledigt' : '',
        ),
      )
      .join('') ||
      empty('CalendarDays', 'Keine eigenen Termine', 'Lege etwa einen Termin zum Reifenwechsel an.')) +
    '</div>' +
    heading('Geplante Wartungen') +
    '<div class="card">' +
    (dueJobs.map(planRow).join('') || row('go:service', 'ListChecks', 'Wartungsplan einrichten')) +
    '</div><p>Für Erinnerungen bei geschlossener App den Termin öffnen und als Kalenderdatei exportieren. Änderungen hier aktualisieren bereits importierte Termine nicht automatisch.</p>'
  )
}
actions.event = (id) => {
  const x = getRow('events', id) || { id: uid(), date: today() }
  modal(
    'Termin',
    field('name', 'Titel', x.name, 'text', 'required list="eventTypes"') +
      '<datalist id="eventTypes"><option>Reifenwechsel</option><option>Ölwechsel</option><option>Hauptuntersuchung</option></datalist>' +
      field('date', 'Termin', x.date, 'date', 'required') +
      field('warn', 'Vorwarnung in Tagen', x.warn ?? get().settings.warnDays, 'n0') +
      field('note', 'Notiz', x.note, 'area') +
      tick('done', 'Erledigt', x.done) +
      (id ? btn('ical:events:' + id, 'Kalenderdatei (.ics)', 'CalendarPlus') : ''),
    async (v) => {
      if (!dupe(get().events, x, (y) => y.date === v.date && y.name === v.name)) return false
      await change((d) => put(d, 'events', { ...x, ...v }))
    },
    'Speichern',
    delKey('events', id),
  )
}
actions.ical = (g, id) => {
  const x = g === 'plans' ? due(get()).find((p) => p.id === id) : getRow(g, id)
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&')
  const dt = x.date.replaceAll('-', ''),
    warn = x.warn ?? get().settings.warnDays
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jimny Garage//DE',
    'BEGIN:VEVENT',
    'UID:' + id + '@jimny.local',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART;VALUE=DATE:' + dt,
    'SUMMARY:' + esc(x.name),
    'DESCRIPTION:' + esc(x.note || 'Jimny Garage'),
    'BEGIN:VALARM',
    'TRIGGER:-P' + warn + 'D',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + esc(x.name),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  download(lines.join('\r\n'), 'Jimny-' + dt + '.ics', 'text/calendar;charset=utf-8')
}
