import { get, save, refs, link, setLink, stillLinked, preview } from './database.js'
import { uid, check } from './model.js'
import { validation } from './backup.js'
import { connect, verify, receive, upload, fingerprint } from './drive.js'
import { shared, localize, equal, reconcile } from './merge.js'
import { template } from './server.js'
import {
  state,
  $,
  $$,
  h,
  actions,
  pages,
  header,
  btn,
  row,
  modal,
  field,
  refresh,
  notify,
  pick,
  download,
  icon,
} from './ui.js'

let timer,
  running,
  again = false,
  problem = null,
  failures = 0,
  stopped = false
function report(text, warn = false) {
  state.syncStatus = text
  document.documentElement.dataset.driveState = warn ? 'attention' : 'normal'
  for (const el of $$('[data-sync]')) el.textContent = text
}
function schedule(delay = 400) {
  clearTimeout(timer)
  if (link?.url && !stopped && !document.hidden) timer = setTimeout(runSync, delay)
}
function busyForm() {
  return $('#sheet').open || document.activeElement?.matches('input,textarea,select')
}
function resetConflict() {
  if (!problem) return
  problem = null
  if (state.page === 'sync') refresh()
}
function success() {
  failures = 0
  const time = new Date().toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  report('Synchronisiert · ' + time)
  if (state.page === 'sync' && !$('#pairFile')) refresh()
}
async function runSync() {
  if (!link?.url || stopped || document.hidden) return
  if (running) {
    again = true
    return
  }
  if (!navigator.onLine) {
    report('Offline · lokal gespeichert', true)
    schedule(15000)
    return
  }
  if (problem && problem.answers.size < problem.conflicts.length) return
  const controller = new AbortController()
  running = controller
  const ctx = link,
    d = get()
  let wait = 15000
  try {
    check(await stillLinked(ctx), 'Verbindung in anderem Fenster geändert. Bitte neu laden.')
    const api = await connect(ctx, controller.signal)
    const head = await api.head(ctx.rev)
    if (stopped || ctx !== link || d !== get()) {
      again = true
      return
    }
    if (head.rev > ctx.rev) {
      if (busyForm()) {
        report('Neuer Stand · nach dem Bearbeiten')
        wait = 3000
        return
      }
      const incoming = localize(head.data, d)
      validation(incoming, { get: (id) => head.files[id] })
      const answers = problem?.rev === head.rev && problem?.d === d ? problem.answers : new Map()
      const { result, conflicts } = reconcile(ctx.base, shared(d), head.data, answers)
      if (conflicts.length) {
        problem = { conflicts, answers: new Map(), rev: head.rev, d }
        report('Konflikt · Version auswählen', true)
        if (state.page === 'sync') refresh()
        else notify('Änderungen prüfen unter Mehr → Geräte verbinden', true)
        return
      }
      report('Änderungen laden …')
      const current = refs(d),
        merged = localize(result, d)
      const add = await receive(api, merged, current, head.files, report)
      if (d !== get() || link !== ctx || stopped || busyForm()) {
        again = true
        return
      }
      validation(merged, { get: (id) => add.get(id) || (current.has(id) ? { size: 1 } : null) })
      await save(merged, add, { ...ctx, stamp: uid(), base: head.data, files: head.files, rev: head.rev })
      problem = null
      refresh()
      if (!equal(result, head.data)) {
        report('Zusammengeführt · wird gesendet …')
        again = true
      } else success()
      return
    }
    check(ctx.rev || !ctx.join, 'Noch kein Stand in Drive. Erst das andere Gerät synchronisieren.')
    const snapshot = shared(d)
    if (ctx.rev && equal(ctx.base, snapshot)) {
      success()
      return
    }
    report('Änderungen senden …')
    let live = ctx
    const files = await upload(api, snapshot, { ...ctx.files, ...ctx.pending }, report, async (pending) => {
      check(!stopped && live === link, 'Verbindung geändert.')
      await setLink({ ...live, pending }, live)
      live = link
    })
    if (stopped || !(await stillLinked(live)) || d !== get()) {
      again = true
      return
    }
    const rev = await api.commit(ctx.rev, snapshot, files)
    if (stopped) return
    await setLink({ ...live, rev, base: snapshot, files, pending: {} }, live)
    if (d !== get()) again = true
    else success()
  } catch (err) {
    if (stopped) return
    if (err.code === 'stale') {
      again = true
      report('Änderungen zusammenführen …')
    } else {
      wait = Math.min(120000, 5000 * 2 ** Math.min(5, failures++))
      report(navigator.onLine ? 'Lokal gespeichert · ' + err.message : 'Offline · lokal gespeichert', true)
    }
  } finally {
    running = null
    if (again) {
      wait = 450
      again = false
    }
    schedule(wait)
  }
}
export function startSync() {
  window.addEventListener('garagechange', () => {
    if (!link?.url) return
    resetConflict()
    report(navigator.onLine ? 'Lokal gespeichert · Abgleich folgt' : 'Offline · lokal gespeichert', true)
    schedule()
  })
  window.addEventListener('online', () => schedule(0))
  window.addEventListener('offline', () => {
    if (link?.url) report('Offline · lokal gespeichert', true)
  })
  document.addEventListener('visibilitychange', () => schedule(0))
  window.addEventListener('pageshow', () => schedule(0))
  schedule(0)
}

const note = (s) => '<p class="driveNote">' + h(s) + '</p>'
const card = (title, text, action = '') =>
  '<section class="card driveCard"><h2>' + h(title) + '</h2>' + note(text) + action + '</section>'
const consent =
  'Meine Garage inklusive Fahrzeugdaten, Fotos und Dokumenten verschlüsselt über Google Drive abgleichen? Einträge werden zusammengeführt. Spätere Löschungen gelten auf allen verbundenen Geräten. Vorher auf beiden Geräten ein Backup sichern.'
const groupNames = {
  manualKm: 'Startkilometer',
  vehicle: 'Fahrzeug',
  settings: 'Einstellungen',
  hero: 'Titelbild',
  fuel: 'Tankbuch',
  service: 'Serviceheft',
  parts: 'Teile',
  templates: 'Wartungsvorlagen',
  issues: 'Fehlerprotokoll',
  repairs: 'Geplante Reparaturen',
  guides: 'Handbuch',
  fluids: 'Betriebsstoffe',
  checks: 'Zustand',
  docs: 'Dokumente',
  drawings: 'Zeichnung',
  costs: 'Kosten',
  plans: 'Wartungsplan',
  records: 'Kilometerstand',
  events: 'Termin',
}
const labels = {
  name: 'Name',
  date: 'Datum',
  km: 'Kilometer',
  cost: 'Betrag',
  oil: 'Motoröl',
  note: 'Notiz',
  price: 'Preis',
  l: 'Liter',
  theme: 'Farbschema',
  manualKm: 'Startkilometer',
  code: 'Motorkennung',
  make: 'Hersteller',
  model: 'Modell',
  vin: 'FIN',
  power: 'Leistung',
  category: 'Kategorie',
  warnDays: 'Vorwarntage',
  warnKm: 'Vorwarnung in km',
  full: 'Volltankung',
  everyKm: 'Intervall (km)',
  everyMonths: 'Intervall (Monate)',
  station: 'Tankstelle',
}
function conflictView() {
  if (!problem) return ''
  const index = problem.answers.size,
    x = problem.conflicts[index]
  if (!x) return note('Auswahl wird geprüft …')
  const detail = (a, b) => {
    if (a === undefined) return 'Gelöscht'
    if (a === null || a === '') return 'Leer'
    if (typeof a !== 'object') return String(a)
    return (
      Object.keys(a)
        .filter(
          (k) =>
            !['id', 'updated'].includes(k) && (!equal(a[k], b?.[k]) || ['date', 'name', 'km'].includes(k)),
        )
        .map((k) => (labels[k] || k) + ' · ' + (typeof a[k] === 'object' ? JSON.stringify(a[k]) : a[k]))
        .join('\n') || 'Unverändert'
    )
  }
  return card(
    'Konflikt ' + (index + 1) + ' von ' + problem.conflicts.length,
    (groupNames[x.group] || x.group) +
      ' · ' +
      (x.local?.name || x.remote?.name || labels[x.id] || x.id || 'Welche Version behalten?'),
    ['local', 'remote']
      .map(
        (side, i) =>
          '<div class="driveDiff">' +
          h(detail(x[side], x[i ? 'local' : 'remote'])) +
          '</div>' +
          btn('resolveSync:' + side, i ? 'Drive-Version behalten' : 'Diese Geräteversion behalten'),
      )
      .join(''),
  )
}
pages.sync = () => {
  const title = header('Geräte verbinden', 'Google Drive', '', 'more')
  if (preview || !globalThis.crypto?.subtle)
    return title + note('Bitte die installierte App oder deine GitHub-Pages-Adresse über HTTPS öffnen.')
  const setup = link?.key
    ? card(
        '1 · Apps Script einrichten',
        'Code kopieren und in ein neues, privates Projekt bei script.google.com einfügen. Speichern und „einrichten“ einmal ausführen. Google-Zugriff erlauben.',
        btn('copyScript', 'Google-Code kopieren', 'Copy', 'btn primary') +
          btn('showScript', 'Code anzeigen') +
          '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://script.google.com/home/projects/create">Apps Script öffnen ↗</a>',
      ) +
      card(
        '2 · Web-App bereitstellen',
        '„Bereitstellen“ → „Neue Bereitstellung“ → „Web-App“. Ausführen als „Ich“, Zugriff „Jeder“. Die URL mit /exec kopieren und hier einsetzen.',
        btn('enableDrive', 'Web-App verbinden', 'RefreshCw', 'btn primary'),
      )
    : card(
        'Am ersten Gerät',
        'Richte den Speicher einmal am PC ein. Die App erzeugt einen privaten Schlüssel. Bis zum Verbinden bleiben deine Daten auf diesem Gerät.',
        btn('createDrive', 'Einrichtung starten', 'Settings2', 'btn primary'),
      )
  const pair = card(
    'Am zweiten Gerät',
    'Kopplungsdatei vom ersten Gerät auswählen. Deine bisherigen Einträge werden mit dem Drive-Stand zusammengeführt.',
    btn('joinDrive', 'Kopplungsdatei öffnen', 'FolderDown'),
  )
  return (
    title +
    '<div class="drivePanel">' +
    (link?.url
      ? '<section class="card driveCard"><div class="driveState">' +
        icon('RefreshCw') +
        '<b data-sync role="status">' +
        h(state.syncStatus || 'Abgleich wird geprüft …') +
        '</b></div>' +
        note(
          'Bei geöffneter App etwa alle 15 Sekunden und nach jedem Speichern. Lass die App beim ersten Abgleich geöffnet.',
        ) +
        btn('syncNow', 'Jetzt abgleichen', 'RefreshCw', 'btn primary') +
        '</section>' +
        conflictView() +
        (link.rev
          ? '<div id="pairFile">' +
            card(
              'Weiteres Gerät',
              'Die Datei ist dein privater Zugang. Bewahre sie sicher auf und übertrage sie nur auf deine eigenen Geräte. Niemals auf GitHub hochladen.',
              btn('pairDrive', 'Kopplungsdatei sichern', 'HardDriveDownload'),
            ) +
            '</div>'
          : '') +
        '<div class="card">' +
        row('correctDrive', 'Settings2', 'Web-App-URL korrigieren') +
        row('disconnectDrive', 'X', 'Dieses Gerät trennen', 'Lokale Einträge bleiben erhalten') +
        '</div>'
      : setup +
        pair +
        (link?.key ? btn('disconnectDrive', 'Einrichtung verwerfen') : '') +
        note(
          'Vorher auf beiden Geräten unter „Daten und Sicherung“ ein Backup erstellen. Nur den allgemeinen App-Code auf GitHub hochladen.',
        )) +
    '</div>'
  )
}
actions.createDrive = async () => {
  if (link) return
  await setLink({ key: uid() + uid() })
  refresh()
}
async function script() {
  check(link?.key && !link.url)
  return template.replace('AUTH_DIGEST', await fingerprint(link.key))
}
actions.showScript = async () =>
  modal(
    'Code für Google',
    field(
      'script',
      'Gesamten Inhalt in Code.gs einfügen',
      await script(),
      'area',
      'readonly class="scriptText" spellcheck="false"',
    ) + btn('selectScript', 'Alles auswählen', 'Copy'),
  )
actions.selectScript = () => {
  const el = $('.scriptText')
  el.focus()
  el.select()
  el.setSelectionRange(0, el.value.length)
}
actions.copyScript = async () => {
  try {
    await navigator.clipboard.writeText(await script())
    notify('Code kopiert')
  } catch {
    await actions.showScript()
  }
}
async function activate(url, key, join) {
  verify({ url, key })
  if (!confirm(consent)) return false
  await setLink({ url, key, join, rev: 0, files: {}, pending: {}, base: null })
  stopped = false
  failures = 0
  problem = null
  report('Verbindung prüfen …')
  refresh()
  schedule(100)
  return true
}
actions.enableDrive = () =>
  modal(
    'Web-App verbinden',
    field(
      'url',
      'Web-App-URL',
      '',
      'url',
      'required autocapitalize="off" placeholder="https://script.google.com/…"',
    ) + note('Nur die Adresse aus deinem eigenen Google-Projekt verwenden.'),
    (v) => activate(v.url.trim(), link.key, false),
    'Abgleich aktivieren',
  )
actions.joinDrive = () =>
  pick(async (file) => {
    check(file.size < 6000, 'Bitte die kleine Kopplungsdatei auswählen.')
    let p
    try {
      p = JSON.parse(await file.text())
    } catch {}
    check(p?.format === 'jimny-pair-1', 'Bitte Jimny-Kopplung.json auswählen.')
    if (link?.key && !confirm('Bisherige Einrichtung auf diesem Gerät ersetzen?')) return
    await activate(p.url, p.key, true)
  }, '.json,application/json,text/plain')
actions.pairDrive = () => {
  check(link?.rev > 0)
  download(
    JSON.stringify({ format: 'jimny-pair-1', url: link.url, key: link.key }),
    'Jimny-Kopplung.json',
    'application/json',
  )
}
actions.syncNow = () => {
  if (!problem) {
    if (!running) report('Verbindung prüfen …')
    schedule(0)
  } else notify('Bitte zuerst die Version auswählen.')
}
actions.resolveSync = (side) => {
  const conflict = problem?.conflicts[problem.answers.size]
  if (!conflict || !confirm('Diese Version für beide Geräte übernehmen?')) return
  problem.answers.set(conflict.key, side)
  refresh()
  if (problem.answers.size === problem.conflicts.length) schedule(0)
}
actions.disconnectDrive = async () => {
  if (
    !confirm(
      'Verbindung und Schlüssel von diesem Gerät entfernen? Sichere zuvor die Kopplungsdatei. Ausstehende Änderungen bleiben lokal. Die Daten in Drive und auf dem Gerät bleiben erhalten.',
    )
  )
    return
  stopped = true
  clearTimeout(timer)
  running?.abort()
  try {
    // Eine noch laufende lokale Transaktion darf die Trennung nicht rückgängig machen.
    while (running) await new Promise((resolve) => setTimeout(resolve, 30))
    await setLink(null)
    problem = null
    state.syncStatus = ''
    refresh()
  } finally {
    stopped = false
    schedule()
  }
}

actions.correctDrive = () =>
  modal(
    'Adresse korrigieren',
    field('url', 'Adresse derselben Web-App', link.url, 'url', 'required autocapitalize="off"'),
    async (v) => {
      const next = { ...link, url: v.url.trim() }
      verify(next)
      check(!running, 'Abgleich läuft noch. Kurz warten und erneut versuchen.')
      if (
        !confirm(
          'Diese Adresse gehört zu deiner eigenen Web-App? Zugriff nur über dein eigenes Apps Script zulassen.',
        )
      )
        return false
      stopped = true
      try {
        await setLink(next)
        resetConflict()
        report('Verbindung prüfen …')
      } finally {
        stopped = false
        schedule()
      }
    },
    'Adresse ändern',
  )
