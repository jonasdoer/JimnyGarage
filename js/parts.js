import { cats, uid, today, matches, clean, check } from './model.js'
import { get, change, put, fileOf, readFile } from './database.js'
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
  run,
} from './ui.js'
import { zoomPanel, zoomInit, imageIn } from './documents.js'
let tab = 'all',
  q = '',
  category = ''
actions.partTab = (v) => {
  tab = v
  refresh()
}
actions.findPart = () => {
  tab = 'all'
  q = category = ''
  go('parts')
  $('#search').focus()
}
pages.parts = () =>
  header(
    'Ersatzteile',
    get().drawings.length + ' Zeichnungen',
    round('catalog', 'ExternalLink', 'PartSouq') + round('part', 'Plus', 'Teil hinzufügen', 'accent'),
  ) +
  search(q, 'OEM-Nummer oder Bezeichnung') +
  choose('cat', [['', 'Alle Baugruppen'], ...cats], category) +
  segment(
    [
      ['all', 'Alle'],
      ['fav', 'Favoriten'],
      ['shop', 'Einkauf'],
      ['plans', 'Pläne'],
    ],
    tab,
    'partTab',
  ) +
  '<div id="partsRows"></div>'
export function partsList() {
  function draw() {
    const d = get(),
      items = d.parts.filter(
        (x) =>
          (tab === 'all' || x[tab]) &&
          (!category || x.category === category) &&
          matches(q, x.name, x.num, x.alt, x.category, x.note, x.maker),
      )
    const plans = d.drawings.filter(
      (x) =>
        (!category || x.category === category) &&
        matches(q, x.name, x.category, x.index, ...(x.pins || []).flatMap((y) => [y.name, y.num])),
    )
    $('#partsRows').innerHTML =
      (tab !== 'plans'
        ? heading(
            tab === 'all' ? 'Meine Teile' : tab === 'fav' ? 'Favoriten' : 'Einkaufsliste',
            link('part', 'Hinzufügen'),
          ) +
          '<div class="card">' +
          (items
            .map(
              (x) =>
                '<div class="partline">' +
                row(
                  'part:' + x.id,
                  x.fav ? 'Star' : x.shop ? 'ShoppingCart' : 'Component',
                  x.name,
                  x.num + (x.unchecked ? ' · Zuordnung prüfen' : ''),
                  x.price != null ? eur(x.price) : '',
                ) +
                round('copy:' + x.id, 'Copy', 'OEM kopieren') +
                '</div>',
            )
            .join('') || empty('PackageSearch', 'Keine Teile gefunden')) +
          '</div>'
        : '') +
      (['all', 'plans'].includes(tab)
        ? heading('Explosionszeichnungen', round('newDrawing', 'FilePlus2', 'Zeichnung hinzufügen')) +
          (plans.length
            ? '<small>' +
              plans.length +
              ' Treffer · Varianten und OEM immer in der Originaltabelle prüfen.</small><div class="card">' +
              plans
                .map((x) =>
                  row(
                    'drawing:' + x.id,
                    'Layers',
                    x.name,
                    x.category + ' · ' + (x.files.length - 1) + ' Tabellen',
                  ),
                )
                .join('') +
              '</div>'
            : empty(
                'Layers',
                d.drawings.length ? 'Keine Zeichnungen gefunden' : 'Lokaler Katalog',
                d.drawings.length
                  ? 'Suche oder Baugruppe ändern.'
                  : 'Importiere dein Privatpaket oder ergänze eigene Zeichnungen.',
                d.drawings.length ? '' : btn('profile', 'Privatpaket laden', 'FolderOpen'),
              ))
        : '') +
      '<div class="card">' +
      row('catalog', 'ExternalLink', 'PartSouq öffnen', 'Onlinekatalog') +
      '</div>'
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
actions.catalog = () => {
  const v = get().vehicle
  let url = 'https://partsouq.com/'
  if (v.vin)
    url =
      v.catalog && v.catalog.toUpperCase().includes('/' + v.vin.toUpperCase() + '/')
        ? v.catalog
        : 'https://partsouq.com/en/search/all?q=' + encodeURIComponent(v.vin)
  check(new URL(url).origin === 'https://partsouq.com', 'Katalogadresse ungültig.')
  if (
    confirm(
      v.vin
        ? 'Der externe Aufruf übermittelt deine FIN an PartSouq. Einverstanden?'
        : 'PartSouq im Browser öffnen?',
    )
  )
    window.open(url, '_blank', 'noopener,noreferrer')
}
actions.copy = async (id) => {
  const x = getRow('parts', id)
  try {
    await navigator.clipboard.writeText(x.num)
    notify('Teilenummer kopiert')
  } catch {
    prompt('Zum Kopieren markieren', x.num)
  }
}
actions.part = (id, drawing, index) => {
  const y = getRow('drawings', drawing),
    pin = y?.pins?.[index]
  const d = get(),
    x = getRow('parts', id) || {
      id: uid(),
      category: y?.category || category || 'Motor',
      drawing,
      position: pin?.pos,
      num: pin?.num,
      name: pin?.name,
      unchecked: true,
    }
  modal(
    id ? 'Ersatzteil' : 'Neues Ersatzteil',
    (id
      ? '<div class="bar">' +
        btn('copy:' + id, 'Kopieren', 'Copy') +
        btn('service:::' + id, 'Einbau', 'Wrench') +
        '</div>'
      : '') +
      field('num', 'OEM-Nummer', x.num, 'text', 'required') +
      field('name', 'Bezeichnung', x.name, 'text', 'required') +
      field('category', 'Baugruppe', x.category, cats) +
      tick('unchecked', 'Fahrzeugzuordnung noch prüfen', x.unchecked) +
      pair(tick('fav', 'Favorit', x.fav), tick('shop', 'Einkaufsliste', x.shop)) +
      field('drawing', 'Explosionszeichnung', x.drawing, [
        ['', 'Keine'],
        ...d.drawings.map((y) => [y.id, y.name]),
      ]) +
      (x.drawing ? link('drawing:' + x.drawing, 'Zeichnung ansehen') : '') +
      pair(field('position', 'Position', x.position), field('maker', 'Hersteller', x.maker)) +
      field('alt', 'Alternative Nummern', x.alt) +
      field('source', 'Bezugsquelle', x.source) +
      field('price', 'Preis (€)', x.price, 'n2') +
      '<small>Preis zur Orientierung. Kosten nur einmal im Serviceheft oder in der Kostenübersicht eintragen.</small>' +
      pair(field('date', 'Einbaudatum', x.date, 'date'), field('km', 'Einbau bei km', x.km, 'n0')) +
      field('note', 'Notiz', x.note, 'area') +
      d.service
        .filter((z) => z.parts.includes(x.id))
        .map((z) => row('service:' + z.id, 'Wrench', z.name, date(z.date)))
        .join(''),
    async (v) => {
      if (!dupe(d.parts, x, (y) => clean(v.num) === clean(y.num))) return false
      await change((data) => put(data, 'parts', { ...x, ...v }))
    },
    'Speichern',
    delKey('parts', id),
  )
}
actions.newDrawing = () =>
  modal(
    'Zeichnung hinzufügen',
    field('name', 'Bezeichnung', '', 'text', 'required') +
      field('category', 'Baugruppe', category, cats) +
      uploads('image', 'Zeichnung auswählen', false, 'image/*') +
      uploads('tables', 'Tabellen als Bilder', true, 'image/*'),
    async (v, f) => {
      check(f.image.files[0], 'Bitte eine Zeichnung auswählen.')
      const add = new Map()
      for (const file of [f.image.files[0], ...f.tables.files]) {
        const b = fileOf(file)
        check(b.type.startsWith('image/'), 'Bitte ein Bild wählen.')
        add.set(uid(), b)
      }
      await change((d) => put(d, 'drawings', { id: uid(), ...v, files: [...add.keys()] }), add)
    },
  )
actions.drawing = async (id, i = '0') => {
  const d = get(),
    x = getRow('drawings', id),
    index = Number(i),
    b = await readFile(x.files[index])
  const related = d.parts.filter((z) => z.drawing === id)
  modal(
    x.name,
    '<div class="bar">' +
      (index ? btn('drawing:' + id, 'Zeichnung', 'Layers') : '') +
      (x.files.length > 1
        ? choose(
            'table',
            x.files.map((_, n) => [n, n ? 'Teileliste ' + n : 'Zeichnung']),
            index,
          )
        : '') +
      round('part::' + id, 'Plus', 'Teil übernehmen') +
      '</div>' +
      zoomPanel() +
      '<div id="pinInfo"></div><small>Zum Vergrößern zwei Finger verwenden. Zuordnung und Varianten in der Originaltabelle prüfen.</small>' +
      related
        .map((z) =>
          row('part:' + z.id, 'Component', (z.position ? 'Pos. ' + z.position + ' · ' : '') + z.name, z.num),
        )
        .join('') +
      '<div class="bar">' +
      (!index ? link('mark', 'Position verknüpfen') : '') +
      link('downloadDrawing', 'Original') +
      round('remove:drawings:' + id, 'Trash2', 'Zeichnung löschen', 'danger') +
      '</div>',
  )
  if ($('#table')) $('#table').onchange = (e) => run(() => actions.drawing(id, e.target.value))
  actions.downloadDrawing = () => download(b, x.name + '.' + b.type.split('/')[1])
  const paper = zoomInit()
  imageIn(paper, b)
  if (index) return
  for (const [j, p] of (x.pins || []).entries()) {
    const m = document.createElement('button')
    m.type = 'button'
    m.textContent = p.pos
    m.className = 'pin'
    m.style.top = p.y + '%'
    m.style.left = p.x + '%'
    m.onclick = () => {
      const saved = related.find((z) => clean(z.num) === clean(p.num))
      $('#pinInfo').innerHTML =
        row(
          saved ? 'part:' + saved.id : 'part::' + id + ':' + j,
          'Component',
          'Pos. ' + p.pos + ' · ' + p.name,
          p.num + (saved ? '' : ' · Als Teil übernehmen'),
        ) + (p.custom ? link('unpin:' + j, 'Verknüpfung lösen') : '')
    }
    paper.appendChild(m)
  }
  actions.unpin = async (j) => {
    if (confirm('Verknüpfung löschen?')) {
      await change((data) => data.drawings.find((z) => z.id === id).pins.splice(+j, 1))
      await actions.drawing(id)
    }
  }
  actions.mark = () => {
    $('#pinInfo').innerHTML = '<p class="notice">Tippe auf die Positionsnummer im Bild.</p>'
    paper.onclick = (e) => {
      if (e.target.closest('button')) return
      const box = paper.getBoundingClientRect(),
        posX = (100 * (e.clientX - box.x)) / box.width,
        posY = (100 * (e.clientY - box.y)) / box.height
      modal(
        'Position zuordnen',
        field('pos', 'Position', '', 'text', 'required') +
          field('name', 'Teilebezeichnung', '', 'text', 'required') +
          field('num', 'OEM laut Tabelle', '', 'text', 'required'),
        async (v) => {
          await change((data) => {
            const item = data.drawings.find((z) => z.id === id)
            ;(item.pins ??= []).push({ ...v, x: posX, y: posY, custom: true })
          })
          await actions.drawing(id)
          return false
        },
      )
    }
  }
}
