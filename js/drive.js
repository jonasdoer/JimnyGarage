import { uid, check } from './model.js'
import { readFile, refs } from './database.js'

const utf = (s) => new TextEncoder().encode(s)
const hash = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', utf(s)))
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const authKey = async (key) => hex(await hash('jimny:auth:' + key))
export const fingerprint = async (key) => hex(await hash(await authKey(key)))
export function verify({ url, key }) {
  check(
    typeof url === 'string' &&
      /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{12,}\/exec$/.test(url),
    'Bitte die Google-Web-App-URL mit /exec am Ende einsetzen.',
  )
  check(typeof key === 'string' && /^[a-f0-9]{64}$/.test(key), 'Ungültige Kopplungsdatei.')
}
function base64(arr) {
  let s = ''
  for (let i = 0; i < arr.length; i += 16384) s += String.fromCharCode(...arr.subarray(i, i + 16384))
  return btoa(s)
}
const errors = {
  auth: 'Zugang abgelehnt. Gehören Google-Code und Kopplungsdatei zusammen?',
  setup: 'Im Apps Script zuerst „einrichten“ ausführen.',
  missing: 'Eine Anlage fehlt in Drive. Den Ordner prüfen.',
  size: 'Datenpaket zu groß oder ungültig.',
  busy: 'Anderes Gerät speichert. Neuer Versuch folgt.',
  drive: 'Google Drive meldet einen Fehler. Berechtigungen, Speicher und Kontingent prüfen.',
  collision: 'Anlage schon vorhanden. Neuer Versuch folgt.',
  stale: 'Neuer Stand in Drive. Abgleich wird wiederholt.',
}
export async function connect(ctx, signal) {
  verify(ctx)
  const auth = await authKey(ctx.key)
  const key = await crypto.subtle.importKey('raw', await hash('jimny:enc:' + ctx.key), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
  async function call(op, body = {}) {
    signal.throwIfAborted?.()
    const abort = new AbortController(),
      cancel = () => abort.abort()
    signal.addEventListener('abort', cancel, { once: true })
    const timer = setTimeout(cancel, 90000)
    let res
    try {
      const reply = await fetch(ctx.url, {
        method: 'POST',
        signal: abort.signal,
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'follow',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ auth, op, ...body }),
      })
      check(reply.ok)
      res = await reply.json()
      check(res && typeof res === 'object')
    } catch {
      throw Error('Google nicht erreichbar. Internet, /exec-Adresse und Zugriff „Jeder“ prüfen.')
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
    if (res.error)
      throw Object.assign(Error(errors[res.error] || 'Google-Anfrage fehlgeschlagen.'), { code: res.error })
    return res
  }
  async function seal(label, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: utf(label) },
      key,
      bytes,
    )
    const result = new Uint8Array(12 + cipher.byteLength)
    result.set(iv)
    result.set(new Uint8Array(cipher), 12)
    const s = base64(result)
    check(s.length <= 8000000, errors.size)
    return s
  }
  async function open(label, s) {
    try {
      const blob = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(s)
        : Uint8Array.from(atob(s), (x) => x.charCodeAt(0))
      return new Uint8Array(
        await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: blob.subarray(0, 12), additionalData: utf(label) },
          key,
          blob.subarray(12),
        ),
      )
    } catch {
      throw Error('Schlüssel oder verschlüsselte Daten ungültig. Lokaler Stand bleibt erhalten.')
    }
  }
  return {
    async head(rev) {
      const res = await call('head', { rev })
      check(
        Number.isSafeInteger(res.rev) && res.rev >= rev,
        'Älterer oder ungültiger Drive-Stand. Abgleich gestoppt.',
      )
      if (res.rev === rev) return { rev }
      const packet = JSON.parse(fflate.strFromU8(fflate.gunzipSync(await open('head:' + res.rev, res.data))))
      check(packet.format === 1 && packet.data && packet.files, 'Unbekannte Sync-Version. App aktualisieren.')
      return { rev: res.rev, data: packet.data, files: packet.files }
    },
    async commit(rev, data, files) {
      const bytes = fflate.gzipSync(utf(JSON.stringify({ format: 1, data, files })))
      const res = await call('commit', { rev, data: await seal('head:' + (rev + 1), bytes) })
      check(res.rev === rev + 1, 'Speicherbestätigung fehlt.')
      return res.rev
    },
    async send(entries) {
      const id = uid()
      const data = await seal('block:' + id, fflate.zipSync(entries, { level: 0 }))
      check((await call('block', { id, data })).ok === true, 'Übertragung unbestätigt.')
      return id
    },
    async read(id) {
      const res = await call('read', { id })
      return fflate.unzipSync(await open('block:' + id, res.data))
    },
  }
}

// Die Datei-ID ist unveränderlich. Mehrere kleine Bilder teilen sich einen Drive-Aufruf.
const limit = 2600000
export async function upload(api, data, known, progress, checkpoint) {
  const files = Object.create(null)
  let batch = Object.create(null),
    size = 0,
    count = 0
  const missing = []
  for (const id of refs(data)) {
    if (Object.hasOwn(known, id)) files[id] = known[id]
    else missing.push(id)
  }
  async function flush() {
    if (!size) return
    progress('Anlagen senden · Paket ' + ++count)
    const block = await api.send(batch)
    for (const id of Object.keys(batch)) files[id].blocks.push(block)
    batch = Object.create(null)
    size = 0
    await checkpoint(
      Object.fromEntries(Object.entries(files).filter(([, v]) => v.complete && v.blocks.length)),
    )
  }
  for (const id of missing) {
    const blob = await readFile(id)
    if (size + blob.size > limit) await flush()
    files[id] = { type: blob.type, blocks: [], size: blob.size, complete: false }
    for (let start = 0; start < blob.size; start += limit) {
      const piece = new Uint8Array(await blob.slice(start, start + limit).arrayBuffer())
      files[id].complete = start + piece.length === blob.size
      batch[id] = piece
      size += piece.length
      if (size >= limit) await flush()
    }
  }
  await flush()
  return files
}
export async function receive(api, data, known, files, progress) {
  const ids = [...refs(data)].filter((id) => !known.has(id))
  const blocks = new Set(),
    parts = new Map(),
    add = new Map()
  for (const id of ids) {
    const f = files[id]
    check(
      f &&
        /^(image\/(jpeg|png|heic|heif|webp)|video\/(mp4|quicktime|webm)|application\/pdf)$/.test(f.type) &&
        Array.isArray(f.blocks) &&
        f.blocks.length,
      'Anlagenverzeichnis unvollständig.',
    )
    for (const b of f.blocks) {
      check(/^[a-f0-9]{32}$/.test(b))
      blocks.add(b)
    }
    parts.set(id, new Map())
  }
  let i = 0
  for (const b of blocks) {
    progress('Anlagen laden · ' + ++i + ' von ' + blocks.size)
    const packet = await api.read(b)
    for (const [id, piece] of Object.entries(packet)) parts.get(id)?.set(b, piece)
  }
  for (const id of ids) {
    const f = files[id],
      chunks = f.blocks.map((b) => parts.get(id).get(b))
    check(
      chunks.every((x) => x?.length),
      'Anlage unvollständig.',
    )
    const blob = new Blob(chunks, { type: f.type })
    check(blob.size === f.size, 'Dateigröße stimmt nicht überein.')
    add.set(id, blob)
  }
  return add
}
