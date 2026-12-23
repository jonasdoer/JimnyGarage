import { productName, units, unitPrice, lineText } from './materials.js'
import { attached } from './documents.js'
import { suspendSheet } from './ui.js'
import { cats, uid, today, matches, clean, check, recent, number, preservePartHistory } from './model.js'
import { get, change, put, doc, fileOf, readFile } from './database.js'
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
    'Teilebibliothek',
    get().drawings.length + ' Zeichnungen',
    round('catalog', 'ExternalLink', 'PartSouq') + round('part', 'Plus', 'Teil hinzufügen', 'accent'),
  ) +
  search(q, 'Produkt, Hersteller oder Nummer') +
  choose('cat', [['', 'Alle Baugruppen'], ...cats], category) +
  segment(
    [
      ['all', 'Alle'],
      ['fluid', 'Betriebsstoffe'],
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
          (tab === 'all' || (tab === 'fluid' ? x.unit === 'l' : x[tab])) &&
          (!category || x.category === category) &&
          matches(q, productName(x), x.article, x.num, x.alt, x.category, x.note, x.maker),
      )
    const plans = d.drawings.filter(
      (x) =>
        (!category || x.category === category) &&
        matches(q, x.name, x.category, x.index, ...(x.pins || []).flatMap((y) => [y.name, y.num])),
    )
    $('#partsRows').innerHTML =
      (tab !== 'plans'
        ? heading(
            ({all:'Meine Teile', fluid:'Betriebsstoffe', fav:'Favoriten', shop:'Einkaufsliste'})[tab],
            link('part', 'Hinzufügen'),
          ) +
          '<div class="card">' +
          (items
            .map(
              (x) =>
                '<div class="partline">' +
                row(
                  'part:' + x.id,
                  x.fav ? 'Star' : x.unit === 'l' ? 'Droplet' : x.shop ? 'ShoppingCart' : 'Component',
                  x.name,
                  [x.maker, x.product, x.grade, x.num, x.article, x.unchecked ? 'Zuordnung prüfen' : '']
                    .filter(Boolean).join(' · '),
                  x.price != null ? eur(unitPrice(x)) + (x.unit === 'l' ? '/l' : '') : '',
                ) +
                (x.num || x.article ? round('copy:' + x.id, 'Copy', 'Nummer kopieren') : '') +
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
    await navigator.clipboard.writeText(x.num || x.article)
    notify('Teilenummer kopiert')
  } catch {
    prompt('Zum Kopieren markieren', x.num || x.article)
  }
}
actions.part = (id, drawing, index, added, suggestedName) => {
  const y = getRow('drawings', drawing),
    pin = y?.pins?.[index]
  const d = get(),
    x = getRow('parts', id) || {
      id: uid(),
      category: y?.category || category || 'Motor',
      drawing,
      position: pin?.pos,
      num: pin?.num,
      name: pin?.name || suggestedName,
      unit: tab === 'fluid' && !drawing && !added ? 'l' : 'Stk.',
      unchecked: !!drawing,
    }
  const history = d.service.filter(z => z.parts.includes(x.id) || z.lines?.some(l => l.part === x.id))
    .sort(recent)
  if (added) suspendSheet() // Der Serviceentwurf wird beim Schließen wiederhergestellt.
  const form = modal(
    id ? 'Produkt bearbeiten' : 'Neues Produkt',
    (id ? '<div class="bar">' +
      (x.num || x.article ? btn('copy:' + id, 'Kopieren', 'Copy') : '') +
      btn('service:::' + id, 'Verwenden', 'Wrench', 'btn primary grow') + '</div>' : '') +
    field('name', 'Bezeichnung', x.name, 'text', 'required placeholder="z. B. Motoröl oder Ölfilter"') +
    pair(field('unit', 'Einheit', x.unit, units), field('category', 'Baugruppe', x.category, cats)) +
    pair(field('maker', 'Hersteller', x.maker), field('product', 'Produktlinie', x.product)) +
    '<div class="fluidFields">' +
    pair(field('grade', 'Viskosität / Sorte', x.grade, 'text', 'placeholder="z. B. 5W-40"'),
      field('pack', 'Gebinde (l)', x.pack ?? 1, 'n3', 'required')) + '</div>' +
    field('price', 'Stückpreis (€)', x.price, 'n2') + '<small class="unitPrice"></small>' +
    pair(field('article', 'Artikelnummer', x.article), field('num', 'OEM-Nummer', x.num)) +
    field('source', 'Bezugsquelle', x.source) +
    pair(tick('fav', 'Favorit', x.fav), tick('shop', 'Einkaufsliste', x.shop)) +
    (id ? heading('Verwendung', tag(history.length)) +
      (history.map(z => {
        const line = z.lines?.find(l => l.part === x.id)
        return row('service:' + z.id, 'Wrench', z.name,
          [date(z.date), km(z.km), line && lineText(line)].filter(Boolean).join(' · '))
      }).join('') || '<small>Noch kein Serviceeintrag.</small>') : '') +
    '<details' + (drawing ? ' open' : '') + '><summary>Zuordnung und Einbau</summary>' +
    tick('unchecked', 'Fahrzeugzuordnung noch prüfen', x.unchecked) +
    field('drawing', 'Explosionszeichnung', x.drawing, [
      ['', 'Keine'], ...d.drawings.map(y => [y.id, y.name]),
    ]) +
    (x.drawing ? link('drawing:' + x.drawing, 'Zeichnung ansehen') : '') +
    field('position', 'Position', x.position) +
    field('alt', 'Alternative Nummern', x.alt) +
    pair(field('date', 'Einbaudatum', x.date, 'date'), field('km', 'Einbau bei km', x.km, 'n0')) +
    '</details>' + field('note', 'Notiz', x.note, 'area') + attached(x.id) +
    uploads('photo', 'Produktfoto hinzufügen', false, 'image/*'),
    async (v, f) => {
      if (!dupe(d.parts, x, y => (clean(v.num) && clean(v.num) === clean(y.num)) ||
        (clean(v.article) && clean(v.article) === clean(y.article) && clean(v.maker) === clean(y.maker)) ||
        (!v.num && !v.article && clean(productName(v)) === clean(productName(y))))) return false
      if (v.unit === 'l') {
        check(v.pack > 0, 'Bitte Gebindegröße in Litern eingeben.')
        check(unitPrice(v) < 1e9, 'Bitte Gebindegröße und Preis prüfen.')
      } else {
        v.pack = null
        v.grade = ''
      }
      const product = { ...x, ...v }, files = new Map(), photo = f.elements.photo.files[0]
      await change((data) => {
        if (id) preservePartHistory(data, id)
        put(data, 'parts', product)
        if (photo) {
          const image = doc(data, files, photo, 'Fotos', x.id, today(), 'Produktfoto · ' + v.name)
          check(image.type.startsWith('image/'), 'Bitte ein Bild auswählen.')
        }
      }, files)
      added?.(product)
    },
    added ? 'Speichern und hinzufügen' : 'Speichern',
    delKey('parts', id),
  )
  function updatePrice() {
    const {unit, pack, price} = form.elements
    const liquid = unit.value === 'l'
    $('.fluidFields', form).hidden = !liquid
    pack.disabled = !liquid
    $('span', price.closest('label')).textContent = liquid ? 'Gebindepreis (€)' : 'Stückpreis (€)'
    const hint = $('.unitPrice', form)
    hint.textContent = ''
    if (liquid && price.value) {
      try {
        const size = number(pack.value, 3)
        if (size) hint.textContent = eur(number(price.value) / size) + ' pro Liter'
      } catch { /* Eingabe noch nicht vollständig */ }
    }
  }
  form.oninput = updatePrice
  updatePrice()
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
