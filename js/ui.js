import { number, check, today, uid, okDate, preservePartHistory } from './model.js'
import { change, get, put } from './database.js'
import { icons } from './icons.js'
export const $ = (s, node = document) => node.querySelector(s)
export const $$ = (s, node = document) => [...node.querySelectorAll(s)]
export const h = (v) =>
  String(v ?? '').replace(
    /[<>"'&]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const fmt = (n, d = 0) =>
  n == null ? '–' : Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d })
export const eur = (x) => fmt(x, 2) + ' €',
  km = (x) => fmt(x) + ' km',
  date = (x) => (okDate(x) ? x.split('-').reverse().join('.') : 'Offen')
export const icon = (name, size = 21) =>
  `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.Circle}</svg>`
export const btn = (act, text, symbol = '', css = 'btn', title = '') =>
  `<button type="button" class="${h(css)}" data-a="${h(act)}" ${title ? 'aria-label="' + h(title) + '" title="' + h(title) + '"' : ''}>${symbol ? icon(symbol) : ''}${h(text)}</button>`
export const round = (act, symbol, title, extra = '') => btn(act, '', symbol, 'round ' + extra, title)
export const link = (act, text) => btn(act, text, '', 'link')
export const heading = (name, action = '') => `<div class="heading"><h2>${h(name)}</h2>${action}</div>`
export const header = (name, sub = '', buttons = '', back = '') =>
  `<header class="pagehead">${back ? round('go:' + back, 'ChevronLeft', 'Zurück') : ''}<div><h1>${h(name)}</h1>${sub ? '<small>' + h(sub) + '</small>' : ''}</div><aside>${buttons}</aside></header>`
export const row = (act, sym, title, sub = '', end = '', css = '') =>
  `<button type="button" data-a="${h(act)}" class="row ${css}"><span class="tile">${icon(sym)}</span><span class="grow"><b>${h(title)}</b>${sub ? '<small>' + h(sub) + '</small>' : ''}</span>${end ? '<strong>' + h(end) + '</strong>' : ''}${icon('ChevronRight', 16)}</button>`
export const empty = (sym, text, sub = '', actions = '') =>
  `<div class="empty">${icon(sym, 32)}<b>${h(text)}</b><small>${h(sub)}</small>${actions}</div>`
export const metric = (name, value, unit = '', symbol = '', act = '') =>
  `<${act ? 'button type="button" data-a="' + h(act) + '"' : 'div'} class="metric card"><small>${symbol ? icon(symbol, 17) : ''}${h(name)}</small><b>${h(value)} <em>${h(unit)}</em></b></${act ? 'button' : 'div'}>`
export const tag = (text, css = '') => `<span class="tag ${css}">${h(text)}</span>`
export const opts = (arr, v) =>
  arr
    .map((item) => {
      const [key, label] = Array.isArray(item) ? item : [item, item]
      return `<option value="${h(key)}" ${String(v ?? '') === String(key) ? 'selected' : ''}>${h(label)}</option>`
    })
    .join('')
export function field(k, label, v = '', type = 'text', extra = '') {
  const numeric = /^n[0-4]$/.test(type)
  const value = numeric ? String(v ?? '').replace('.', ',') : v
  const att = 'name="' + h(k) + '" ' + extra
  return `<label class="field"><span>${h(label)}</span>${type === 'area' ? '<textarea rows="3" ' + att + '>' + h(v) + '</textarea>' : Array.isArray(type) ? '<select ' + att + '>' + opts(type, v) + '</select>' : '<input ' + att + ' ' + (numeric ? 'type="text" inputmode="' + (type === 'n0' ? 'numeric' : 'decimal') + '" data-n="' + type[1] + '"' : 'type="' + type + '"') + ' value="' + h(value) + '">'}</label>`
}
export const tick = (k, label, v = false, val = '1') =>
  `<label class="tick"><input name="${h(k)}" type="checkbox" value="${h(val)}" ${v ? 'checked' : ''}>${h(label)}</label>`
export const pair = (...items) => '<div class="pair">' + items.join('') + '</div>'
export const uploads = (
  k,
  title,
  multi = true,
  accept = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,application/pdf',
) =>
  `<label class="attach">${icon('Paperclip', 18)}<span>${h(title)}</span><input type="file" name="${k}" accept="${accept}" ${multi ? 'multiple' : ''}></label>`
export const search = (q, placeholder) =>
  `<label class="search">${icon('Search', 19)}<input type="search" autocomplete="off" placeholder="${h(placeholder)}" aria-label="${h(placeholder)}" id="search" value="${h(q)}"></label>`
export const segment = (values, active, action) =>
  '<div class="segment">' +
  values.map(([k, label]) => btn(action + ':' + k, label, '', active === k ? 'active' : '')).join('') +
  '</div>'
export const choose = (k, list, v) =>
  '<select aria-label="Filter" id="' + h(k) + '">' + opts(list, v) + '</select>'
export function values(form) {
  const obj = {}
  for (const el of form.elements) {
    if (!el.name || el.type === 'file' || el.disabled) continue
    if (el.type === 'checkbox') {
      obj[el.name] = el.checked
      continue
    }
    try {
      obj[el.name] = el.dataset.n != null ? number(el.value, +el.dataset.n) : el.value.trim()
    } catch {
      el.focus()
      throw Error('Bitte prüfen – ' + el.closest('label').innerText)
    }
    if (el.required && obj[el.name] === '') throw Error('Ein Pflichtfeld fehlt.')
  }
  return obj
}
export const actions = {},
  pages = {},
  state = { page: 'garage', render: null }
export const run = async (fn) => {
  try {
    return await fn()
  } catch (err) {
    console.error(err)
    notify(err.message || 'Aktion fehlgeschlagen.', true)
  }
}
export function notify(msg, error = false) {
  const el = $('#toast')
  ;($('#sheet').open ? $('#sheet') : document.body).append(el)
  el.textContent = msg
  el.className = error ? 'error' : 'show'
  clearTimeout(notify.id)
  notify.id = setTimeout(() => (el.className = ''), error ? 6500 : 2900)
}
export function go(p) {
  state.page = p
  refresh(true)
}
export function refresh(top = false) {
  state.render(top)
}
// Restore the original form nodes, including unsaved edits and selected files.
let parentSheet
export function suspendSheet() {
  const dlg = $('#sheet')
  document.body.append($('#toast'))
  parentSheet = { nodes: [...dlg.childNodes], top: dlg.scrollTop }
  dlg.replaceChildren()
}
export function close() {
  if ($('#inspector')) {
    actions.backToForm()
    return
  }
  const dlg = $('#sheet')
  if (parentSheet) {
    document.body.append($('#toast'))
    dlg.replaceChildren(...parentSheet.nodes)
    dlg.scrollTop = parentSheet.top
    parentSheet = null
    return
  }
  if (dlg.open) dlg.close()
  document.body.append($('#toast'))
  dlg.innerHTML = ''
  document.body.classList.remove('locked')
}
export function modal(title, content, onSave = null, submit = 'Speichern', del = '') {
  const dlg = $('#sheet')
  document.body.append($('#toast'))
  dlg.innerHTML = `<div class="sheethead"><h2>${h(title)}</h2>${round('close', 'X', 'Schließen')}</div><form id="edit" autocomplete="off"><div class="body">${content}</div>${onSave ? '<footer>' + (del ? round(del, 'Trash2', 'Löschen', 'danger') : '') + '<button class="btn primary grow" type="submit">' + icon('Check', 18) + h(submit) + '</button></footer>' : ''}</form>`
  document.body.classList.add('locked')
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
  const f = $('#edit')
  f.onsubmit = (e) => {
    e.preventDefault()
    if (!onSave) return
    run(async () => {
      const sub = $('button[type=submit]', f)
      sub.disabled = true
      try {
        if ((await onSave(values(f), f)) === false) return
        close()
        refresh()
        notify('Gespeichert')
      } finally {
        sub.disabled = false
      }
    })
  }
  return f
}
export const pick = (handler, accept = 'image/*', camera = false) => {
  const i = document.createElement('input')
  i.type = 'file'
  i.accept = accept
  if (camera) i.setAttribute('capture', 'environment')
  i.onchange = () => {
    if (i.files[0]) run(() => handler(i.files[0]))
  }
  i.click()
}
export function download(data, name, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 120000)
}
export function listView(render, setup) {
  $('#view').innerHTML = render()
  setup?.()
}
export const getRow = (g, id) => get()[g].find((x) => x.id === id)
export const dupe = (list, x, test) =>
  !list.some((y) => x.id !== y.id && test(y)) ||
  confirm('Ein ähnlicher Eintrag existiert schon. Trotzdem speichern?')
export const delKey = (g, id) => (id ? 'remove:' + g + ':' + id : '')
actions.close = close
actions.go = (p) => {
  close()
  go(p)
}
actions.remove = async (g, id) => {
  if (
    !confirm(
      'Eintrag wirklich löschen?' +
        (g === 'docs' ? ' Die Datei wird mitgelöscht.' : ' Verknüpfte Dokumente bleiben in der Akte.'),
    )
  )
    return
  await change((d) => {
    if (g === 'parts') preservePartHistory(d, id)
    d[g] = d[g].filter((x) => x.id !== id)
    for (const x of d.docs) if (x.owner === id) x.owner = ''
    for (const x of [...d.service, ...d.templates, ...d.repairs, ...d.guides])
      for (const key of ['jobs', 'parts']) if (x[key]) x[key] = x[key].filter((k) => k !== id)
    if (g === 'drawings') for (const x of d.parts) if (x.drawing === id) x.drawing = ''
    for (const x of [...d.issues, ...d.repairs, ...d.guides, ...d.service, ...d.fluids]) {
      for (const key of ['related','issue','guide','drawing','linkedService','origin'])
        if (x[key] === id) delete x[key]
    }
  })
  close()
  refresh()
  notify('Eintrag gelöscht')
}
export function bind() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]')
    if (!b) return
    const [k, ...arg] = b.dataset.a.split(':')
    run(() => actions[k](...arg))
  })
  document.addEventListener('change', (e) => {
    const input = e.target
    if (input.closest('.attach'))
      $('span', input.closest('.attach')).textContent =
        [...input.files].map((f) => f.name).join(', ') || 'Datei auswählen'
  })
  $('#sheet').oncancel = (e) => {
    e.preventDefault()
    close()
  }
}
