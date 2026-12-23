import {
  today,
  due,
  fuelStats,
  tasks,
  odo,
  ledger,
  recent,
  days,
  uid,
  total,
  check,
  maxLog,
  clean,
} from './model.js'
import { link as connection, get, change, put, readFile, fileOf, preview, volatile } from './database.js'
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
  state,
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
  tag,
  run,
  go,
} from './ui.js'
import { deadline, remaining, planRow, serviceRow, status } from './maintenance.js'
import { fuelRow } from './fuel.js'
const reminder = (d) =>
  d.settings.backupDays > 0 &&
  days(today(), d.settings.lastBackup || d.settings.since) >= d.settings.backupDays
export function heroSetup() {
  const el = $('#heroPhoto'),
    id = get().hero
  if (el && id)
    run(async () => {
      const b = await readFile(id)
      if (!el.isConnected) return
      const url = URL.createObjectURL(b)
      el.onload = el.onerror = () => URL.revokeObjectURL(url)
      el.src = url
    })
}
const quick = (act, title, symbol) =>
  '<button data-a="' + act + '" class="quick"><span>' + icon(symbol, 23) + '</span>' + title + '</button>'
pages.garage = () => {
  const d = get(),
    v = d.vehicle,
    s = fuelStats(d),
    p = due(d),
    oil = p.find((x) => x.id === 'm0'),
    hu = p.find((x) => x.id === 'm19'),
    next = p.find((z) => z.level !== 'unknown'),
    left = p.filter((x) => x.left != null).sort((a, b) => a.left - b.left)[0]?.left
  const now = today(),
    alerts = tasks(d),
    count = alerts.length + Number(reminder(d))
  const month = new Intl.DateTimeFormat('de-DE', { month: 'long' }).format(new Date())
  const activities = ['fuel', 'service', 'costs', 'records', 'parts', 'docs']
    .flatMap((g) => d[g].filter((x) => x.date && !(g === 'docs' && x.owner)).map((x) => ({ ...x, g })))
    .sort(recent)
    .slice(0, 5)
  const title = v.make + ' ' + v.model,
    info = [v.type, v.power && v.power + ' PS', v.year].filter(Boolean).join(' · ')
  const history = activities
    .map((x) =>
      x.g === 'fuel'
        ? fuelRow(x)
        : x.g === 'service'
          ? serviceRow(x)
          : x.g === 'records'
            ? row('record:' + x.id, 'Gauge', 'Kilometerstand', date(x.date), km(x.km))
            : x.g === 'docs'
              ? row('viewdoc:' + x.id, 'Folder', x.name, date(x.date))
              : x.g === 'parts'
                ? row('part:' + x.id, 'Component', x.name, date(x.date))
                : row('costs:' + x.id, 'Wallet', x.name, date(x.date), eur(x.cost)),
    )
    .join('')
  return `<div class="hero ${d.hero ? '' : 'base'}">
 ${d.hero ? '<img id="heroPhoto" alt="Fahrzeugfoto">' : '<div class="fallback"></div>'}<div class="vignette"></div>
 <div class="heroContent"><div class="brand"><div><i class="brandIcon"></i>Jimny Garage</div><aside>${round('go:reminders', 'Bell', 'Erinnerungen', count ? 'signal' : '')}${round('settings', 'Settings2', 'Einstellungen')}</aside></div>
 <button class="carname" data-a="vehicle"><h1>${h(title)}</h1><span>${v.series ? '<b>' + h(v.series) + '</b>' : ''}${h(info)}</span></button></div></div>
 <div class="homewrap">
 ${connection?.url ? '<button class="driveBadge" data-a="go:sync">' + icon('RefreshCw', 15) + '<span data-sync>' + h(state.syncStatus || 'Abgleich wird geprüft …') + '</span></button>' : ''}
 ${!d.hero && !d.vehicle.vin ? '<div class="install card">' + row('profile', 'FolderDown', 'Deinen Jimny einrichten', 'Privatpaket auswählen') + '</div>' : ''}
 ${alerts.length ? '<div class="card alerts">' + alerts.slice(0, 2).map(planRow).join('') + (alerts.length > 2 ? link('go:reminders', 'Alle ' + alerts.length + ' Hinweise') : '') + '</div>' : ''}
 ${reminder(d) ? '<div class="card">' + row('go:data', 'HardDriveDownload', 'Sicherung empfohlen', 'Exportiere deine Fahrzeugdaten.') + '</div>' : ''}
 <div class="columns"><section>
 <button class="mileage" data-a="record"><span><small>${icon('Gauge', 19)}Kilometerstand</small><strong>${fmt(odo(d))} <em>km</em></strong></span><i>${icon('Pencil', 18)}</i></button>
 <div class="quickbar"><button class="scan" data-a="camera">${icon('ScanLine', 26)}<span>Tankbeleg<br>scannen</span></button>
 ${quick('fuel', 'Tanken', 'Fuel')}${quick('service', 'Service', 'Wrench')}${quick('findPart', 'Teile', 'Search')}</div>
 <div class="card">${row('go:workshop','Wrench','Werkstatt',
   d.issues.filter(x=>x.status!=='Behoben').length + ' offene Fehler · ' +
   d.repairs.filter(x=>x.status!=='Erledigt').length + ' geplante Reparaturen')}<button class="row" data-a="go:lookup">${icon('Search')}<span class="grow">Garage durchsuchen</span>${icon('ChevronRight',16)}</button></div>
 ${heading('Überblick', link('go:stats', 'Statistiken'))}
 <div class="grid overview">
 ${metric('Ø Verbrauch', fmt(s.avg, 2), 'l/100 km', 'Droplets', 'go:stats')}
 ${metric('Letzter Literpreis', fmt(s.last?.price, 3), '€/l', 'Fuel', 'go:fuel')}
 ${metric('Tanken · ' + month, fmt(total(d.fuel.filter((x) => x.date.slice(0, 7) === now.slice(0, 7))), 2), '€', 'CalendarDays', 'go:costs')}
 ${metric('Gesamtkosten', fmt(total(ledger(d)), 2), '€', 'Wallet', 'go:costs')}
 ${metric('Seit Tankstopp', fmt(s.last ? odo(d) - s.last.km : null), 'km', 'Route', 'go:fuel')}
 ${metric('Bis zum Service', fmt(left), 'km', 'Wrench', 'go:service')}</div></section>
 <section>${heading('Wartung', link('go:service', 'Wartungsplan'))}
 <div class="card"><button class="statusline" data-a="go:service"><b>Servicestatus</b>${tag(next ? (next.level === 'good' && p.some((y) => y.level === 'unknown') ? 'Teils ungeklärt' : status[next.level]) : 'Daten fehlen', next?.level === 'good' && p.some((y) => y.level === 'unknown') ? 'unknown' : next?.level || 'unknown')}</button>
 ${next ? planRow(next) : row('go:service', 'CalendarClock', 'Nächste Wartung', 'Intervall ergänzen')}
 ${row(oil?.last ? 'service:' + oil.last.id : 'plan:m0', 'Droplet', 'Letzter Ölwechsel', oil?.last ? date(oil.last.date) : 'Offen', oil?.last ? km(oil.last.km) : '')}
 ${row('plan:m19', 'ShieldCheck', 'Nächste HU / TÜV', hu?.date ? date(hu.date) : 'Termin ergänzen')}</div>
 ${heading('Letzte Aktivitäten')}<div class="card">${history || empty('History', 'Noch keine Einträge')}</div></section></div></div>`
}
actions.record = (id) => {
  const d = get(),
    x = getRow('records', id) || { id: uid(), date: today(), km: odo(d) }
  modal(
    'Kilometerstand',
    field('km', 'Tachostand in km', x.km, 'n0', 'required') +
      field('date', 'Abgelesen am', x.date, 'date', 'required') +
      '<p>Der höchste protokollierte Stand gilt für die Wartungsberechnung.</p>',
    async (v) => {
      const rest = { ...d, records: d.records.filter((y) => y.id !== id) }
      if (!id) check(v.km >= maxLog(rest), 'Eine frühere Ablesung oder ein Eintrag hat einen höheren Stand.')
      if (!dupe(d.records, x, (y) => y.date === v.date && y.km === v.km)) return false
      await change((data) => {
        if (!id && v.km < data.manualKm) data.manualKm = v.km
        put(data, 'records', { ...x, ...v })
      })
    },
    'Übernehmen',
    delKey('records', id),
  )
}
pages.log = () =>
  header(
    'Kilometerstände',
    'Manuelle Ablesungen',
    round('record', 'Plus', 'Ablesung hinzufügen', 'accent'),
    'more',
  ) +
  '<div class="card">' +
  row('vehicle', 'Car', 'Ausgangsstand', 'Fahrzeugprofil', km(get().manualKm)) +
  get()
    .records.slice()
    .sort(recent)
    .map((x) => row('record:' + x.id, 'Gauge', km(x.km), date(x.date)))
    .join('') +
  '</div><p>Tank- und Serviceeinträge zählen automatisch mit. Änderungen an diesen Ständen sind beim jeweiligen Eintrag möglich.</p>'
actions.vehicle = () => {
  const d = get(),
    v = d.vehicle
  const f = (k, title, t = 'text') =>
    field(k, title, v[k], t, k === 'make' || k === 'model' ? 'required' : '')
  modal(
    'Fahrzeugdaten',
    uploads('photo', 'Titelbild wählen', false, 'image/*') +
      pair(f('make', 'Hersteller'), f('model', 'Modell')) +
      pair(f('series', 'Baureihe'), f('year', 'Baujahr')) +
      f('type', 'Motorisierung') +
      f('engine', 'Motor') +
      f('code', 'Motorkennung') +
      pair(f('power', 'Leistung (PS)'), f('fuel', 'Kraftstoff')) +
      f('gear', 'Getriebe') +
      f('drive', 'Antrieb') +
      f('vin', 'FIN') +
      pair(f('oil', 'Motoröl'), f('capacity', 'Tankinhalt (l)', 'n2')) +
      field('manualKm', 'Kilometerstand zum Start', d.manualKm, 'n0') +
      '<small>Der aktuelle Stand ergibt sich aus dem Startwert und allen Ablesungen.</small>',
    async (y, form) => {
      check(y.capacity !== 0, 'Tankinhalt leer lassen oder positiv angeben.')
      if (y.vin) check(/^[A-HJ-NPR-Z0-9]{17}$/i.test(y.vin), 'Eine FIN besteht aus 17 Zeichen.')
      const files = new Map(),
        pic = form.elements.namedItem('photo').files[0]
      if (pic) {
        if (d.hero && !confirm('Bisheriges Titelbild ersetzen?')) return false
        const b = fileOf(pic)
        check(b.type.startsWith('image/'), 'Bitte ein Bild wählen.')
        files.set(uid(), b)
      }
      await change((data) => {
        data.manualKm = y.manualKm
        delete y.manualKm
        data.vehicle = { ...v, ...y }
        if (v.vin !== y.vin) delete data.vehicle.catalog
        if (pic) data.hero = [...files.keys()][0]
      }, files)
    },
  )
}
actions.settings = () => {
  const x = get().settings
  modal(
    'Einstellungen',
    field('theme', 'Erscheinungsbild', x.theme, [
      ['dark', 'Dunkel'],
      ['light', 'Hell'],
      ['auto', 'System'],
    ]) +
      heading('Vorwarnung') +
      pair(
        field('warnKm', 'Kilometer', x.warnKm, 'n0', 'required'),
        field('warnDays', 'Tage', x.warnDays, 'n0', 'required'),
      ) +
      field('backupDays', 'An Sicherung erinnern nach Tagen', x.backupDays, 'n0', 'required') +
      '<small>0 schaltet den Sicherungshinweis aus. Wartungshinweise erscheinen beim Öffnen und bei jeder Änderung.</small>',
    async (v) => change((d) => Object.assign(d.settings, v)),
  )
}
export let offline = preview ? 'Einzeldatei' : 'Wird vorbereitet …'
export function offlineState(s) {
  offline = s
  if ($('#offlineState')) $('#offlineState').textContent = s
}
pages.more = () =>
  header('Mehr', 'Jimny Garage') +
  '<div class="columns"><section><div class="card">' +
  row(
    'vehicle',
    'CarFront',
    'Fahrzeugdaten',
    get().vehicle.make + ' ' + get().vehicle.model + ' · ' + km(odo(get())),
  ) +
  row('go:workshop','Wrench','Werkstatt','Fehler, Reparaturen, Handbuch und Betriebsstoffe') +
  row('go:lookup','Search','Garage durchsuchen') +
  row('go:log', 'Gauge', 'Kilometerstände') +
  row(
    'go:docs',
    'Folders',
    'Fahrzeugakte',
    get().docs.length + (get().docs.length === 1 ? ' Dokument' : ' Dokumente'),
  ) +
  row(
    'go:reminders',
    'Bell',
    'Erinnerungen',
    tasks(get()).length + (tasks(get()).length === 1 ? ' Hinweis' : ' Hinweise'),
  ) +
  '</div></section><section><div class="card">' +
  row('go:stats', 'ChartNoAxesCombined', 'Statistiken') +
  row('go:costs', 'Wallet', 'Kostenübersicht') +
  row(
    'go:sync',
    'RefreshCw',
    'Geräte verbinden',
    connection?.url ? 'Google Drive · Abgleich aktiv' : 'iPhone und PC synchronisieren',
  ) +
  row('go:data', 'Database', 'Daten und Sicherung') +
  row('settings', 'Settings2', 'Einstellungen') +
  '</div></section></div>' +
  '<div class="footnote">Jimny Garage · Version 1.4<br><span id="offlineState">' +
  h(offline) +
  '</span></div>'
pages.data = () =>
  header('Daten', 'Lokal auf diesem Gerät', '', 'more') +
  '<div class="columns"><section>' +
  heading('Sicherung') +
  '<div class="card">' +
  row('backup', 'Download', 'JSON sichern', 'Mit Fotos, Katalog und Dokumenten') +
  row('restore', 'Upload', 'Backup laden', 'PWA, Scriptable oder HTML') +
  row('profile', 'FolderDown', 'Privatpaket ergänzen', 'Profil und Zeichnungen als ZIP') +
  '</div><p>Unverschlüsselte Dateien bitte privat aufbewahren. Beim Löschen der Websitedaten kann die Garage verloren gehen.</p><div id="storage"></div><div id="persist"></div></section><section>' +
  heading('Export') +
  '<div class="card">' +
  row('pdf', 'FileText', 'Serviceheft', 'PDF') +
  row('excel', 'Sheet', 'Excel-Arbeitsmappe', 'XLSX') +
  row('csv', 'FileArchive', 'CSV-Tabellen', 'ZIP') +
  '</div><p>Letzter Sicherungsstart · ' +
  (get().settings.lastBackup ? date(get().settings.lastBackup) : 'Noch keiner') +
  '</p>' +
  (preview ? '' : '<div class="card">' + row('update', 'RefreshCw', 'Auf Updates prüfen') + '</div>') +
  '</section></div>'
export async function storage() {
  const s = await navigator.storage?.estimate?.()
  const el = $('#storage')
  if (navigator.storage?.persist && navigator.storage?.persisted) {
    const keep = await navigator.storage.persisted()
    const box = $('#persist')
    if (box)
      box.innerHTML = keep
        ? '<small>Beständiger Speicher ist aktiviert.</small>'
        : link('persist', 'Beständigen Speicher anfragen')
  }
  if (el)
    el.textContent = s?.usage
      ? 'Websitespeicher belegt · ' + fmt(s.usage / 1048576, 1) + ' MB'
      : 'Belegung im Browser nicht abrufbar.'
}
actions.persist = async () => {
  const granted = await navigator.storage.persist()
  await storage()
  notify(
    granted
      ? 'Beständiger Speicher aktiviert.'
      : 'Der Browser hat die Anfrage abgelehnt. Regelmäßig sichern.',
    !granted,
  )
}
