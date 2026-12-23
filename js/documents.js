import { folders, uid, today, matches, recent, check } from './model.js'
import { change, doc, get, put, readFile, fileOf, preview } from './database.js'
import {
  $,
  $$,
  h,
  icon,
  row,
  modal,
  field,
  btn,
  link,
  empty,
  header,
  choose,
  search,
  round,
  date,
  actions,
  pages,
  getRow,
  delKey,
  dupe,
  download,
  uploads,
  run,
  heading,
  refresh,
  close,
  notify,
} from './ui.js'

export const attached = (owner) =>
  get()
    .docs.filter((y) => y.owner === owner)
    .map((y) => row('inspect:' + y.id, 'Paperclip', y.name, y.category))
    .join('')
let folder = '',
  q = ''
pages.docs = () => {
  const d = get(),
    types = [...new Set([...folders, ...d.docs.map((y) => y.category)])]
  return (
    header(
      'Fahrzeugakte',
      d.docs.length + ' Dokumente',
      round('document', 'Plus', 'Dokument anlegen', 'accent'),
      'more',
    ) +
    search(q, 'Dokumente und Notizen') +
    choose(
      'folder',
      [
        ['', 'Alle Ordner'],
        ...types.map((t) => [t, t + ' (' + d.docs.filter((y) => y.category === t).length + ')']),
      ],
      folder,
    ) +
    '<div id="docRows"></div>'
  )
}
export function docList() {
  function draw() {
    const d = get(),
      groups = Object.create(null)
    for (const x of d.docs.slice().sort(recent)) {
      if (
        (folder && folder !== x.category) ||
        !matches(q, x.name, x.note, x.category, x.original, x.text, d.fuel.find((f) => f.id === x.owner)?.raw)
      )
        continue
      const a = (groups[x.category] ??= [])
      a.push(
        row(
          'viewdoc:' + x.id,
          x.type === 'application/pdf' ? 'FileText' : x.file ? 'Image' : 'Notebook',
          x.name,
          [date(x.date), x.note?.slice(0, 55)].filter(Boolean).join(' · '),
        ),
      )
    }
    $('#docRows').innerHTML =
      Object.entries(groups)
        .map(([k, a]) => heading(k) + '<div class="card">' + a.join('') + '</div>')
        .join('') ||
      empty(
        'FolderOpen',
        q || folder ? 'Keine Treffer' : 'Die Akte ist leer',
        'Hier erscheinen auch Belegfotos und Rechnungen.',
      )
  }
  draw()
  $('#folder').onchange = (e) => {
    folder = e.target.value
    draw()
  }
  $('#search').oninput = (e) => {
    q = e.target.value
    draw()
  }
}
const viewerLib = async () => {
  const m = await import(preview ? window.JG.lib('pdf.min.mjs') : '../libraries/pdf.min.mjs')
  m.GlobalWorkerOptions.workerSrc = preview
    ? window.JG.lib('pdf.worker.min.mjs')
    : new URL('./libraries/pdf.worker.min.mjs', location.href).href
  return m
}
async function pdfOf(b) {
  const lib = await viewerLib()
  return lib.getDocument({
    data: new Uint8Array(await b.arrayBuffer()),
    isEvalSupported: false,
    useSystemFonts: preview,
    standardFontDataUrl: preview ? undefined : new URL('./assets/fonts/', location.href).href,
  }).promise
}
export async function pdfText(b) {
  let pdf
  try {
    pdf = await pdfOf(b)
    let s = ''
    for (let i = 1; i <= pdf.numPages && s.length < 500000; i++) {
      const page = await pdf.getPage(i)
      s += ' ' + (await page.getTextContent()).items.map((x) => x.str).join(' ')
      page.cleanup()
    }
    return s
  } catch {
    return ''
  } finally {
    pdf?.destroy()
  }
}
actions.document = (id) => {
  const d = get(),
    x = getRow('docs', id) || { id: uid(), date: today(), category: folder || 'Notizen' }
  const owners = [
    ['', 'Ohne Zuordnung'],
    ...[...d.issues, ...d.repairs, ...d.guides, ...d.checks].map(x => [x.id, 'Werkstatt · ' + x.name]),
    ...d.parts.map((x) => [x.id, 'Teil · ' + x.name]),
    ...d.service.map((x) => [x.id, date(x.date) + ' · ' + x.name]),
    ...d.fuel.map((x) => [x.id, date(x.date) + ' · Tanken ' + x.km + ' km']),
    ...d.costs.map((x) => [x.id, date(x.date) + ' · ' + x.name]),
  ]
  modal(
    id ? 'Dokument bearbeiten' : 'Dokument hinzufügen',
    uploads('upload', x.file ? 'Datei ersetzen' : 'PDF oder Foto auswählen', false) +
      field('name', 'Titel', x.name, 'text', 'placeholder="Sonst Dateiname"') +
      field('date', 'Datum', x.date, 'date', 'required') +
      field('category', 'Ordner', x.category, [...new Set([...folders, ...d.docs.map((y) => y.category)])]) +
      field('other', 'Oder neuer Ordner') +
      field('owner', 'Verknüpfung', x.owner, owners) +
      field('note', 'Notiz', x.note, 'area'),
    async (v, f) => {
      const file = f.upload.files[0],
        y = {
          ...x,
          ...v,
          name: v.name || file?.name || v.note.slice(0, 40),
          category: v.other || v.category,
        },
        add = new Map()
      check(y.name, 'Gib einen Titel oder eine Notiz ein.')
      if (!dupe(d.docs, y, (z) => z.name === y.name && z.date === y.date)) return false
      if (file) {
        if (x.file && !confirm('Bisherige Datei durch die neue Datei ersetzen?')) return false
        const b = fileOf(file)
        y.original = file.name
        y.type = b.type
        y.size = b.size
        y.file = uid()
        add.set(y.file, b)
        y.text = b.type === 'application/pdf' ? await pdfText(b) : ''
      }
      check(!(y.category in Object.prototype), 'Anderen Ordnernamen wählen.')
      delete y.other
      await change((db) => put(db, 'docs', y), add)
    },
    'Speichern',
    delKey('docs', id),
  )
}
export function zoomPanel() {
  return (
    '<div class="zoomtools">' +
    round('minus', 'Minus', 'Verkleinern') +
    btn('fit', '100 %', '', 'link') +
    round('plus', 'Plus', 'Vergrößern') +
    '</div><div class="pan"><div class="paper"></div></div><div id="zoomhint"></div>'
  )
}
export function zoomInit() {
  const pan = $('.pan'),
    paper = $('.paper', pan),
    touches = new Map()
  let scale = 1,
    last = null,
    distance = 0
  function zoom(v, center) {
    const next = Math.min(8, Math.max(1, v)),
      ratio = next / scale
    const x = center?.x ?? pan.clientWidth / 2,
      y = center?.y ?? pan.clientHeight / 2
    paper.style.width = next * 100 + '%'
    pan.scrollLeft = (pan.scrollLeft + x) * ratio - x
    pan.scrollTop = (pan.scrollTop + y) * ratio - y
    scale = next
    $('[data-a="fit"]').textContent = Math.round(next * 100) + ' %'
  }
  actions.plus = () => zoom(scale * 1.45)
  actions.minus = () => zoom(scale / 1.45)
  actions.fit = () => zoom(1)
  pan.onpointerdown = (e) => {
    touches.set(e.pointerId, e)
    last = e
    distance = 0
    if (!e.target.closest('button')) pan.setPointerCapture(e.pointerId)
  }
  pan.onpointermove = (e) => {
    if (!touches.has(e.pointerId)) return
    touches.set(e.pointerId, e)
    if (touches.size === 2) {
      const [a, b] = [...touches.values()],
        dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        rect = pan.getBoundingClientRect()
      if (distance && dist)
        zoom((scale * dist) / distance, {
          x: (a.clientX + b.clientX) / 2 - rect.x,
          y: (a.clientY + b.clientY) / 2 - rect.y,
        })
      distance = dist
    } else if (last) {
      pan.scrollBy(last.clientX - e.clientX, last.clientY - e.clientY)
    }
    last = e
  }
  pan.onpointerup = pan.onpointercancel = (e) => {
    touches.delete(e.pointerId)
    last = null
    distance = 0
  }
  return paper
}
export function imageIn(paper, b) {
  const src = URL.createObjectURL(b),
    img = new Image()
  img.draggable = false
  img.alt = 'Dokument'
  img.onload = () => URL.revokeObjectURL(src)
  img.onerror = () => {
    URL.revokeObjectURL(src)
    paper.textContent = 'Dieses Bild kann hier nicht angezeigt werden. Bitte Originaldatei öffnen.'
  }
  img.src = src
  paper.prepend(img)
}
export async function showBlob(b) {
  if (b.type.startsWith('video/')) {
    const target = $('.pan')
    const video = document.createElement('video')
    video.controls = video.playsInline = true
    video.style.width = '100%'
    const url = URL.createObjectURL(b)
    const observer = new MutationObserver(() => {
      if (!video.isConnected) {
        video.pause()
        URL.revokeObjectURL(url)
        observer.disconnect()
      }
    })
    $('.zoomtools').hidden = true
    target.replaceWith(video)
    observer.observe($('#sheet'), {childList:true,subtree:true})
    video.src = url
    return
  }
  const paper = zoomInit()
  if (b.type !== 'application/pdf') return imageIn(paper, b)
  paper.textContent = 'PDF wird geöffnet …'
  try {
    const pdf = await pdfOf(b)
    let page = 1
    async function draw(n) {
      if (!paper.isConnected) return
      page = Math.min(pdf.numPages, Math.max(1, n))
      const p = await pdf.getPage(page),
        scale = Math.min(2.5, 1600 / p.getViewport({ scale: 1 }).width)
      if (!paper.isConnected) return
      const view = p.getViewport({ scale }),
        c = document.createElement('canvas')
      c.width = view.width
      c.height = view.height
      paper.replaceChildren(c)
      $('.pan').scrollTop = 0
      $('#zoomhint').innerHTML =
        '<div class="bar">' +
        round('prevpage', 'ChevronLeft', 'Zurück') +
        'Seite ' +
        page +
        ' von ' +
        pdf.numPages +
        round('nextpage', 'ChevronRight', 'Weiter') +
        '</div>'
      await p.render({ canvasContext: c.getContext('2d'), viewport: view }).promise
    }
    actions.nextpage = () => draw(page + 1)
    actions.prevpage = () => draw(page - 1)
    await draw(1)
  } catch {
    paper.textContent = 'Keine Vorschau möglich. Öffne das Original über „Datei speichern“.'
  }
}
actions.viewdoc = async (id) => {
  const x = getRow('docs', id),
    b = x.file ? await readFile(x.file) : null,
    owner = getRow('service', x.owner) || getRow('fuel', x.owner) || getRow('costs', x.owner) || getRow('parts', x.owner)
  modal(
    x.name,
    '<div class="bar">' +
      link('document:' + id, 'Bearbeiten') +
      (b ? link('saveFile', 'Datei speichern') : '') +
      '</div><small>' +
      h(x.category) +
      ' · ' +
      date(x.date) +
      '</small><p class="pre">' +
      h(x.note) +
      '</p>' +
      (b ? zoomPanel() : '') +
      (owner
        ? row(
            (getRow('parts', owner.id) ? 'part:' : owner.l ? 'fuel:' : getRow('costs', owner.id) ? 'costs:' : 'service:') + owner.id,
            'Link',
            owner.name || 'Tankvorgang',
            date(owner.date),
          )
        : ''),
  )
  if (b) {
    actions.saveFile = () => download(b, x.original || x.name + '.' + b.type.split('/')[1])
    await showBlob(b)
  }
}

// Anhang öffnen, ohne einen laufenden Formularentwurf zu verwerfen.
export async function inspect(b, title, docId = '') {
  const dlg = $('#sheet'),
    form = $('#edit'),
    head = $('.sheethead'),
    y = dlg.scrollTop
  form.hidden = true
  head.hidden = true
  const wrap = document.createElement('section')
  wrap.id = 'inspector'
  wrap.innerHTML =
    '<div class="sheethead"><h2>' +
    h(title) +
    '</h2>' +
    round('backToForm', 'X', 'Zurück zum Eintrag') +
    '</div><div class="body">' +
    zoomPanel() +
    (docId ? btn('detach', 'Vom Eintrag lösen', 'Link', 'btn wide') : '') +
    '</div>'
  dlg.append(wrap)
  dlg.scrollTop = 0
  actions.backToForm = () => {
    wrap.remove()
    form.hidden = false
    head.hidden = false
    dlg.scrollTop = y
  }
  actions.detach = async () => {
    if (!confirm('Verknüpfung lösen? Das Dokument bleibt in der Fahrzeugakte.')) return
    await change((d) => {
      d.docs.find((x) => x.id === docId).owner = ''
    })
    $('[data-a="inspect:' + docId + '"]', form)?.remove()
    actions.backToForm()
  }
  await showBlob(b)
}
actions.inspect = async (id) => {
  const x = getRow('docs', id)
  if (!x.file) {
    notify(x.note || x.name)
    return
  }
  await inspect(await readFile(x.file), x.name, x.id)
}
