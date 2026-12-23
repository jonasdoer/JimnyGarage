import { fluidJobs, cents, check, matches, number, unitPrice, productName, fromPart } from './model.js'
export { unitPrice, productName, fromPart, linesFor } from './model.js'
import { get } from './database.js'
import { $, $$, h, field, pair, round, eur, heading, row, empty, run, actions } from './ui.js'

export const units = [['Stk.', 'Stück'], ['l', 'Liter']]
const decimal = (n) => String(n ?? '').replace('.', ',')
export const lineCost = (line) => line.price == null ? null : cents(line.qty * line.price) / 100
export const lineText = (line) =>
  [line.name, line.num, line.qty == null ? '' : decimal(line.qty) + ' ' + line.unit,
    line.price == null ? '' : eur(lineCost(line))].filter(Boolean).join(' · ')

export const materialPanel = () =>
  '<section class="materials">' + heading('Teile & Betriebsstoffe') +
  '<div class="lines"></div>' +
  '<details class="picker"><summary>＋ Material hinzufügen</summary>' +
  '<input type="search" aria-label="Material suchen" placeholder="Name, Hersteller oder Nummer">' +
  '<div class="options"></div>' +
  '<button class="btn wide createPart" type="button">Neues Produkt anlegen</button></details>' +
  '<div class="bar"><b>Materialsumme</b><strong class="subtotal"></strong></div>' +
  '<small class="priceHint"></small></section>'

export function materialEditor(f, initial, allowUnknown = false) {
  const box = $('.materials', f), holder = $('.lines', box), picker = $('.picker', box)
  const search = $('input[type=search]', box), manual = f.elements.material
  const lines = new Map()
  function read(el) {
    const line = lines.get(el)
    const raw = $('.qty', el).value.trim()
    if (line.unit === 'Stk.') check(/^\d*$/.test(raw), 'Bitte ganze Stückzahlen eintragen.')
    const qty = number(raw, line.unit === 'l' ? 3 : 0)
    const price = number($('.rate', el).value, 4)
    check(qty > 0 || (qty == null && allowUnknown && line.qty == null && price == null),
      'Bitte eine positive Menge für ' + line.name + ' eintragen.')
    check(price == null || price * qty < 1e9, 'Bitte Menge und Einzelpreis prüfen.')
    return { ...line, qty, price, forJob: $('.forJob',el)?.value || '' }
  }
  function calculate(strict = false) {
    const data = []
    let missing = false, sum = null
    for (const [el] of lines) {
      let cost = null
      try {
        const item = read(el)
        data.push(item)
        cost = lineCost(item)
        if (cost != null) sum = (sum || 0) + cents(cost)
      } catch (e) {
        if (strict) {
          el.scrollIntoView({ block: 'center' })
          throw e
        }
      }
      $('.amount', el).textContent = cost == null ? 'Offen' : eur(cost)
      if (cost == null) missing = true
    }
    const value = sum == null ? null : sum / 100
    if (strict) check(value == null || value < 1e9, 'Materialsumme zu groß.')
    $('.subtotal', box).textContent = value == null ? '–' : eur(value)
    $('.priceHint', box).textContent = missing ? 'Nur Positionen mit Menge und Preis zählen zur Summe.' : ''
    if (manual) {
      manual.placeholder = value == null ? 'Optional' : eur(value) + ' automatisch'
      const total = f.elements.cost
      try {
        const labour = number(f.elements.labour.value)
        const material = number(manual.value) ?? value
        const gross = number(total.value) ??
          (material == null && labour == null ? null : (cents(material || 0) + cents(labour || 0)) / 100)
        $('.gross', f).textContent = gross == null ? '–' : eur(gross)
      } catch {
        $('.gross', f).textContent = '–'
      }
    }
    return { lines: data, parts: [...new Set(data.map((l) => l.part))], sum: value }
  }
  function append(item) {
    const el = document.createElement('div')
    el.className = 'card material'
    const liquid = item.unit === 'l'
    el.innerHTML =
      '<div class="partline"><div class="grow"><b>' + h(item.name) + '</b><small>' +
      h(item.num) + '</small></div><b class="amount"></b>' +
      round('', 'X', 'Entfernen · ' + item.name) + '</div>' +
      pair(field('', liquid ? 'Menge (l)' : 'Stückzahl', item.qty, liquid ? 'n3' : 'n0',
        'class="qty" placeholder="' + (allowUnknown && item.qty == null ? 'Offen' : 'Menge') + '"'),
        field('', '€ / ' + item.unit, item.price, 'n4', 'class="rate" placeholder="Offen"'))
    if (liquid) el.innerHTML += field('', 'Einsatzbereich', item.forJob,
      [['','Automatisch bei einem Wechsel'],...get().plans.filter(p=>fluidJobs.includes(p.id)).map(p=>[p.id,p.name])],
      'class="forJob"')
    const current = get().parts.find(p => p.id === item.part)
    if (!allowUnknown && current && (current.unit || 'Stk.') === item.unit &&
        current.price != null && item.price !== unitPrice(current)) {
      const update = document.createElement('button')
      update.type = 'button'
      update.className = 'link'
      update.textContent = 'Aktuellen Preis übernehmen · ' + eur(unitPrice(current)) + '/' + item.unit
      update.onclick = () => {
        $('.rate', el).value = decimal(unitPrice(current))
        update.remove()
        calculate()
      }
      el.append(update)
    }
    const remove = $('.partline button', el)
    remove.removeAttribute('data-a')
    remove.onclick = () => { lines.delete(el); el.remove(); calculate(); choices() }
    lines.set(el, item)
    holder.append(el)
  }
  function add(p) {
    append(fromPart(p))
    picker.open = false
    search.value = ''
    calculate()
    choices()
    $('.qty', holder.lastElementChild).focus()
  }
  function choices() {
    const ids = new Set([...lines.values()].map(l => l.part))
    const options = get().parts.filter(p => !ids.has(p.id) &&
      matches(search.value, productName(p), p.num, p.article, p.alt, p.category))
      .sort((a,b) => Number(!!b.fav) - Number(!!a.fav) || a.name.localeCompare(b.name, 'de'))
    const target = $('.options', box)
    target.innerHTML = options.map(p => row('', p.fav ? 'Star' : p.unit === 'l' ? 'Droplet' : 'Component',
      p.name, [p.maker,p.product,p.grade,p.num,p.article].filter(Boolean).join(' · '),
      p.price == null ? '' : eur(unitPrice(p)) + '/' + (p.unit || 'Stk.'))).join('') ||
      empty('PackageSearch', 'Keine weiteren Treffer')
    $$('button', target).forEach((button, i) => {
      button.removeAttribute('data-a')
      button.onclick = () => add(options[i])
    })
  }
  initial.forEach(append)
  search.oninput = choices
  search.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault() }
  $('.createPart', box).onclick = () => run(() => actions.part('', '', '', add, search.value.trim()))
  f.addEventListener('input', () => calculate())
  choices()
  calculate()
  return () => calculate(true)
}
