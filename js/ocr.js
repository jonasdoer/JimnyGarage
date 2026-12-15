import { okDate, number, check } from './model.js'
import { preview } from './database.js'
export function receipt(raw) {
  const s = String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/(\d)\s*([.,])\s*(\d)/g, '$1$2$3')
  const result = {},
    set = (k, re, i = 1) => {
      const a = s.match(re)
      if (a) result[k] = a[i].trim()
    }
  set(
    'station',
    /\b(Aral|Shell|Esso|JET|Westfalen|TotalEnergies|Total Tankstelle|HEM|AVIA|Star Tankstelle|Raiffeisen|ORLEN|Q1|OIL!|ED Tankstelle|Markant|Agip|Eni|bft|Tankcenter|AutoHof|TotalEnergies Station)\b/i,
  )
  if (!result.station) set('station', /^([^\n]{0,35}Tankstelle[^\n]{0,30})$/im)
  set(
    'address',
    /^\s*([^\n]{1,48}(?:strasse|straße|str\.?|weg|platz|ring|allee|damm|chaussee|markt|ufer|gasse)\s*\d+[a-z]?)\b/im,
  )
  set('city', /\b(\d{5}\s+[a-zA-ZäöüÄÖÜß][\wäöüÄÖÜß .-]{1,36})/)
  const dt = s.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/)
  const iso = dt
    ? (dt[3].length === 2 ? '20' : '') + dt[3] + '-' + dt[2].padStart(2, '0') + '-' + dt[1].padStart(2, '0')
    : s.match(/\b\d{4}-\d\d-\d\d\b/)?.[0]
  if (okDate(iso)) result.date = iso
  set('time', /\b((?:[01]?\d|2[0-3]):[0-5]\d)\b/)
  if (result.time) result.time = result.time.padStart(5, '0')
  set(
    'kind',
    /\b((?:(?:Ultimate|V-Power|Premium|Excellium)\s+)?Diesel(?:\s+B[0-9]+)?|Super(?: Plus)?(?: E(?:10|5))?|Benzin|HVO100|E10|E5)\b/i,
  )
  set(
    'receipt',
    /(?:beleg|bon|rechnung|quittung)(?:s)?[ .-]*(?:nummer|nr\.?|no\.?|#)?[ :#-]*([A-Z0-9/-]*\d[A-Z0-9/-]*)/i,
  )
  set('l', /\b(\d{1,3}[.,]\d{1,3})\s*(?:l(?:tr\.?|iter)?\b|ℓ|[1I|]\s*[x×*])/i)
  if (!result.l) set('l', /\b(?:liter|menge)\s*:?\s*(\d{1,3}[.,]\d{1,3})\b/i)
  set('price', /\b(\d[.,]\d{3})\s*(?:€|eur)?\s*\/\s*l/i)
  if (!result.price) set('price', /(?:[x×*à@]|je\s*l|literpreis|pro\s*liter)\s*:?\s*(\d[.,]\d{2,3})\b/i)
  if (!result.price) set('price', /\b([0-3][.,]\d{3})\b/)
  set(
    'cost',
    /\b(?:gesamt(?:betrag|summe)?|summe|zu zahlen|endbetrag|brutto|total)\b[^\d\n]{0,18}(\d{1,5}[.,]\d{2})\b/i,
  )
  if (!result.cost) set('cost', /\b(?:betrag|kartenzahlung|zahlung)\b[^\d\n]{0,16}(\d{1,5}[.,]\d{2})\b/i)
  set('discount', /(?:rabatt|nachlass|gutschein|ersparnis)[^\d\n]{0,14}(\d+[.,]\d{2})\b/i)
  for (const k of ['l', 'price', 'cost', 'discount']) if (result[k]) result[k] = number(result[k], 3)
  return result
}
function raster(file) {
  return new Promise((resolve, reject) => {
    const im = new Image(),
      url = URL.createObjectURL(file)
    im.onload = () => {
      URL.revokeObjectURL(url)
      const c = document.createElement('canvas'),
        s = Math.min(2400 / Math.max(im.width, im.height), 2)
      c.width = im.width * s
      c.height = im.height * s
      const ctx = c.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(im, 0, 0, c.width, c.height)
      const p = ctx.getImageData(0, 0, c.width, c.height)
      for (let i = 0; i < p.data.length; i += 4) {
        const a = p.data
        p.data[i] =
          p.data[i + 1] =
          p.data[i + 2] =
            (a[i] * 0.3 + a[i + 1] * 0.6 + a[i + 2] * 0.1 - 128) * 1.25 + 128
      }
      ctx.putImageData(p, 0, 0)
      resolve(c)
    }
    im.onerror = () => {
      URL.revokeObjectURL(url)
      reject(Error('Bildformat nicht lesbar. Bitte JPEG wählen.'))
    }
    im.src = url
  })
}
export async function scan(file, progress) {
  const image = await raster(file),
    lib = new URL('./libraries/', location.href).href
  let worker, timeout
  const config = {
    workerPath: lib + 'worker.min.js',
    corePath: lib + 'tesseract-core-lstm.wasm.js',
    langPath: lib,
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: (m) => {
      if (m.status === 'recognizing text') progress(Math.round(100 * m.progress))
    },
  }
  if (preview) Object.assign(config, window.JG.ocr())
  try {
    return await Promise.race([
      (async () => {
        worker = await window.Tesseract.createWorker('deu', 1, config)
        await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
        const { data } = await worker.recognize(image)
        return data
      })(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error('Zeitüberschreitung bei der Erkennung.')), 90000)
      }),
    ])
  } finally {
    clearTimeout(timeout)
    worker?.terminate()
    image.height = image.width = 0
  }
}
