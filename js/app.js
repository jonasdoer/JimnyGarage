import { get, openDB, preview, volatile } from './database.js'
import { $, $$, h, actions, pages, state, refresh, go, bind, btn, icon, run, notify } from './ui.js'
import { heroSetup, offlineState, storage } from './dashboard.js'
import { serviceList } from './maintenance.js'
import { partsList } from './parts.js'
import { docList } from './documents.js'
import { statsSetup } from './statistics.js'
import './backup.js'
import { conditionSetup } from './condition.js'
import { workshopSetup } from './workshop.js'
import { lookupSetup } from './lookup.js'
import { startSync } from './sync.js'
const tabs = [
  ['garage', 'Garage', 'House'],
  ['fuel', 'Tanken', 'Fuel'],
  ['service', 'Service', 'Wrench'],
  ['parts', 'Teile', 'Component'],
  ['more', 'Mehr', 'Ellipsis'],
]
const theme = matchMedia('(prefers-color-scheme:light)')
function colors() {
  const value = get().settings.theme,
    light = value === 'light' || (value === 'auto' && theme.matches)
  document.documentElement.dataset.theme = light ? 'light' : 'dark'
  $('meta[name=theme-color]').content = light ? '#eef2ed' : '#101412'
}
state.render = (top) => {
  const p = state.page,
    root = tabs.some(([id]) => id === p) ? p : 'more'
  colors()
  const main = $('#view')
  const content = pages[p]()
  $('#nav').innerHTML = tabs
    .map(
      ([id, text, sym]) =>
        '<button type="button" data-a="go:' +
        id +
        '" ' +
        (id === root ? 'aria-current="page"' : '') +
        '>' +
        icon(sym, 23) +
        text +
        '</button>',
    )
    .join('')
  main.className = p === 'garage' ? 'garage' : 'page'
  main.innerHTML = content
  if (top) {
    window.scrollTo(0, 0)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      main.animate?.(
        [
          { opacity: 0.65, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 190 },
      )
  }
  ;({
    garage: heroSetup,
    condition: conditionSetup,
    workshop: workshopSetup,
    lookup: lookupSetup,
    service: serviceList,
    parts: partsList,
    docs: docList,
    stats: statsSetup,
    costs: statsSetup,
    data: storage,
  })[p]?.()
}
async function offline() {
  if (preview) return
  if (!('serviceWorker' in navigator)) {
    offlineState('Offline-Modus benötigt HTTPS oder localhost.')
    return
  }
  try {
    const reg = await navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
    function listen(sw) {
      if (!sw) return
      sw.addEventListener('statechange', () => {
        if (sw.state === 'redundant' && !reg.active)
          offlineState('Download fehlgeschlagen. Online erneut öffnen.')
        if (sw.state === 'installed' && navigator.serviceWorker.controller)
          notify('Update verfügbar. Alle App-Fenster schließen und erneut öffnen.')
      })
    }
    actions.update = async () => {
      await reg.update()
      notify(
        reg.waiting
          ? 'Update bereit. Alle App-Fenster schließen.'
          : reg.installing
            ? 'Update wird geladen …'
            : 'App ist aktuell.',
      )
    }
    listen(reg.installing)
    reg.onupdatefound = () => listen(reg.installing)
    await navigator.serviceWorker.ready
    offlineState('Offline verfügbar')
  } catch {
    offlineState('Offline-Einrichtung fehlgeschlagen. Online erneut öffnen.')
  }
}
actions.update = () => offline()
async function start() {
  await openDB()
  bind()
  refresh(true)
  document.getElementById('boot').remove()
  if (volatile) $('#warning').textContent = 'Vorschau ohne dauerhaften Speicher. Vor dem Schließen sichern.'
  theme.addEventListener?.('change', colors)
  const recheck = () => {
    if (!document.hidden && !$('#sheet').open && ['garage', 'service', 'reminders'].includes(state.page))
      refresh()
  }
  document.addEventListener('visibilitychange', recheck)
  window.addEventListener('pageshow', recheck)
  offline()
  if (!preview) startSync()
}
start().catch((e) => {
  console.error(e)
  $('#boot').innerHTML =
    '<b>Garage nicht geöffnet</b><p>' +
    h(e.message) +
    '</p><button class="btn" type="button" onclick="location.reload()">Erneut versuchen</button>'
})
