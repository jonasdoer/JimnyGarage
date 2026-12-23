import { seed, uid, check, upgrade } from './model.js'
let db,
  current,
  files = new Map()
export const preview = !!globalThis.JG
export const get = () => current
export let link = null
// Die Verbindung liegt außerhalb der exportierten Garage. Jeder Wechsel hat eine eigene Kennung.
export async function setLink(next, expected = link) {
  check(db && expected === link, 'Verbindung geändert. Bitte neu laden.')
  const replacement = next ? { ...next, stamp: uid() } : null
  await new Promise((resolve, reject) => {
    const tx = db.transaction('meta', 'readwrite')
    const m = tx.objectStore('meta'),
      req = m.get('link')
    req.onsuccess = () => {
      if (req.result?.stamp !== expected?.stamp) return tx.abort()
      m.put(replacement, 'link')
    }
    tx.oncomplete = resolve
    tx.onabort = () =>
      reject(Error('Verbindung konnte nicht gespeichert werden. Andere Fenster schließen und neu laden.'))
  })
  link = replacement
}
export async function stillLinked(ctx) {
  return (
    ctx === link &&
    (await request(db.transaction('meta').objectStore('meta').get('link')))?.stamp === ctx?.stamp
  )
}
export let volatile = false
const scope = (globalThis.location?.pathname || '').replace(/(index\.html)?$/, '')
const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
export async function openDB() {
  try {
    const open = indexedDB.open(preview ? 'Jimny-Vorschau-3' : 'JimnyGarage:' + scope, 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('meta')
      open.result.createObjectStore('files')
    }
    db = await request(open)
    db.onversionchange = () => db.close()
    const meta = db.transaction('meta').objectStore('meta')
    const pair = await Promise.all([request(meta.get('garage')), request(meta.get('link'))])
    current = pair[0]
    link = pair[1] || null
  } catch (err) {
    if (!preview)
      throw Error(
        'Lokaler Speicher blockiert. Öffne die App in einem normalen Browserfenster und erlaube Websitedaten.',
      )
    volatile = true
    db = null
  }
  if (current) upgrade(current)
  if (!current) {
    current = seed()
    if (preview) {
      current = { ...current, ...window.JG.initial }
      await save(current, new Map([['hero', decode(window.JG.photo)]]))
    }
  }
}
export const readFile = async (id) => {
  const b = db ? await request(db.transaction('files').objectStore('files').get(id)) : files.get(id)
  if (b?.bytes instanceof ArrayBuffer) return new Blob([b.bytes], { type: b.type })
  check(b instanceof Blob, 'Die Datei fehlt im lokalen Speicher.')
  return b
}
export function refs(d) {
  return new Set(
    [d.hero, ...d.docs.map((x) => x.file), ...d.drawings.flatMap((x) => x.files)].filter(Boolean),
  )
}
export function decode(s) {
  const m = /^data:([-\w+./]+);base64,([A-Za-z0-9+/=]+)$/.exec(s)
  check(
    m && /^(image\/(jpeg|png|heic|heif|webp)|video\/(mp4|quicktime|webm)|application\/pdf)$/i.test(m[1]),
    'Dateiformat nicht unterstützt.',
  )
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(m[2])
    : Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))
  check(bytes.length > 0)
  return new Blob([bytes], { type: m[1] })
}
export function encode(b) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(b)
  })
}
export function fileOf(f) {
  let type =
    {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      heic: 'image/heic',
      heif: 'image/heif',
      webp: 'image/webp',
      pdf: 'application/pdf',
      mp4: 'video/mp4',
      mov: 'video/quicktime',
      webm: 'video/webm',
    }[f.name.split('.').pop().toLowerCase()] || f.type
  check(
    ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp', 'application/pdf', 'video/mp4', 'video/quicktime', 'video/webm'].includes(type) &&
      f.size,
    'Erlaubt sind PDF, JPEG, PNG, WebP, HEIC/HEIF, MP4, MOV und WebM.',
  )
  return f.slice(0, f.size, type)
}
let busy = false
export async function save(next, add = new Map(), network = null) {
  check(!busy, 'Speichern läuft bereits.')
  busy = true
  try {
    const expected = link,
      prev = current,
      n = { ...next, rev: prev.rev + 1, changed: Date.now() },
      keep = refs(n),
      drop = [...refs(prev)].filter((k) => !keep.has(k))
    // WebKit kann Blob-Schreibvorgänge im privaten Modus ablehnen. Vor der Transaktion lesen.
    const payload = new Map()
    if (db)
      for (const [k, b] of add)
        if (keep.has(k)) payload.set(k, { bytes: await b.arrayBuffer(), type: b.type })
    if (db)
      await new Promise((resolve, reject) => {
        const tx = db.transaction(['meta', 'files'], 'readwrite'),
          meta = tx.objectStore('meta'),
          bin = tx.objectStore('files')
        let reason
        tx.oncomplete = resolve
        tx.onabort = () =>
          reject(
            reason ||
              Error('Speichern fehlgeschlagen. Prüfe den freien Gerätespeicher. ' + (tx.error?.name || '')),
          )
        const ck = meta.get('link'),
          q = meta.get('garage')
        q.onsuccess = () => {
          try {
            check(
              (q.result?.rev ?? 0) === prev.rev,
              'In einem anderen Fenster wurden Daten geändert. Bitte neu laden.',
            )
            if (network) {
              check(
                ck.result?.stamp === expected?.stamp && expected === link,
                'Verbindung geändert. Bitte neu laden.',
              )
              meta.put(network, 'link')
            }
            for (const k of drop) bin.delete(k)
            for (const [k, b] of payload) bin.put(b, k)
            meta.put(n, 'garage')
          } catch (e) {
            reason = e
            tx.abort()
          }
        }
      })
    else {
      for (const k of drop) files.delete(k)
      for (const [k, b] of add) files.set(k, b)
    }
    current = n
    if (network) link = network
    else globalThis.dispatchEvent?.(new Event('garagechange'))
  } finally {
    busy = false
  }
}
export const change = async (fn, add) => {
  const next = structuredClone(current)
  fn(next)
  await save(next, add)
}
export function put(d, group, x) {
  x.updated = Date.now()
  d[group] = [x, ...d[group].filter((y) => y.id !== x.id)]
}
export function doc(d, add, f, category, owner = '', date = '', name = '') {
  const file = uid(),
    b = fileOf(f)
  add.set(file, b)
  const x = {
    name: name || f.name,
    original: f.name,
    id: uid(),
    file,
    category,
    owner,
    date,
    size: b.size,
    type: b.type,
  }
  put(d, 'docs', x)
  return x
}
