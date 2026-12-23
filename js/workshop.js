import { cats, fluidJobs, check, today, uid, due, recent, linesFor, productName, matches } from './model.js'
import { get, change, put, doc } from './database.js'
import { $, $$, actions, pages, getRow, header, h, field, pair, row, modal, tick, btn, heading,
  date, km, eur, empty, uploads, delKey, refresh, link, segment, choose, search } from './ui.js'
import { materialEditor, materialPanel, lineText } from './materials.js'
import { attached, pdfText } from './documents.js'
import { remaining, deadline, planRow, serviceRow } from './maintenance.js'

const media = 'image/*,application/pdf,video/mp4,video/quicktime,video/webm,.mov'
const priorities = ['Hoch','Normal','Niedrig']
const issueStates = ['Offen','In Bearbeitung','Unter Beobachtung','Behoben']
const repairStates = ['Geplant','In Arbeit','Erledigt']
const list = (items, fallback = 'Noch keine Einträge') => items.length
  ? '<div class="card">' + items.join('') + '</div>' : empty('Notebook', fallback)
const join = (...values) => values.filter(Boolean).join(' · ')
const options = (data, none = 'Keine Zuordnung') =>
  [['',none],...data.map(x => [x.id, join(x.name, x.date && date(x.date))])]
const title = (x) => field('name','Bezeichnung',x.name,'text','required')
const attachments = x => attached(x.id) + uploads('uploads','Fotos, PDF oder Video hinzufügen',true,media)
const when = x => pair(field('date','Datum',x.date,'date','required'), field('km','Kilometerstand',x.km,'n0'))
const summary = x => join(x.date && date(x.date),x.km != null && km(x.km),x.status)
const completed = x => getRow('service',x.linkedService)
const finish = x => completed(x)
  ? heading('Im Serviceheft') + serviceRow(completed(x))
  : tick('finish','Nach dem Speichern ins Serviceheft übernehmen') +
    '<small>Der nächste Schritt öffnet einen Entwurf. Beim Speichern der Reparatur wird der Vorgang abgeschlossen.</small>'

export function workshopSource(x, issue) {
  return { id:x.id, category:'Reparaturen', name:x.name, jobs:x.jobs || [],
    lines:linesFor(x,get()), used:x.used || '', note:[issue?.name, x.symptoms, x.code, x.cause,
    x.measures, x.note].filter(Boolean).join('\n') }
}
async function saveEntry(group, x, f, extra) {
  const files = new Map(), images = { docs: [] }
  for (const file of f.elements.uploads.files) {
    const record = doc(images,files,file,group === 'guides' ? 'Werkstatthandbücher' : 'Werkstatt',
      x.id,x.date || today())
    if (record.type === 'application/pdf') record.text = await pdfText(files.get(record.file))
  }
  await change(d => {
    put(d,group,x)
    for (const rec of images.docs) put(d,'docs',rec)
    extra?.(d)
  },files)
}
async function saveActivity(group, x, values, f, extra) {
  const { finish, ...fields } = values
  const item = {...x,...fields}
  await saveEntry(group,item,f,extra)
  if (finish && !completed(item)) {
    refresh()
    actions.fromWorkshop(workshopSource(item,getRow('issues',item.issue)))
    return false
  }
}
let tab = 'issues', filter = '', term = ''
const tabs = [['issues','Fehler'],['repairs','Planung'],['guides','Handbuch'],['fluids','Betriebsstoffe']]
actions.workTab = next => {
  tab = next
  filter = term = ''
  refresh()
}
pages.workshop = () => {
  const d = get(), labels = {
    issues:['issue','Fehler dokumentieren'], repairs:['repair','Reparatur planen'],
    guides:['guide','Anleitung anlegen'],
  }
  const filters = tab === 'issues' ? issueStates : tab === 'repairs' ? repairStates :
    [...new Set([...cats,...d.guides.map(x=>x.category)])]
  return header('Werkstatt','Diagnose, Reparaturen und Handbuch','','garage') +
    '<div class="card">' + row('go:condition','Camera','Zustand & Rost','Fotos aufnehmen und vergleichen') + '</div>' +
    segment(tabs,tab,'workTab') +
    (tab === 'fluids' ? '' : btn(...labels[tab],'Plus','btn primary wide') +
      search(term,tab === 'issues' ? 'Fehlercode oder Symptom' : 'Bezeichnung oder Stichwort') +
      choose('workFilter',[['',tab === 'guides' ? 'Alle Baugruppen' : 'Alle Status'],...filters],filter)) +
    '<div id="workList"></div>'
}
export function workshopSetup() {
  const d = get()
  function draw() {
    const root = $('#workList')
    if (tab === 'fluids') {
      root.innerHTML = fluidList(d)
      return
    }
    const items = d[tab].filter(x => (!filter || (x.status || x.category) === filter) &&
      matches(term,...Object.values(x).filter(v => typeof v === 'string'),...(x.lines || []).map(lineText)))
    if (tab === 'issues') {
      root.innerHTML = heading('Fehlerprotokoll') + list(items.sort(recent).map(x =>
        row('issue:'+x.id,x.status === 'Behoben' ? 'CircleCheck' : 'ListChecks',
          join(x.code,x.name),summary(x))), 'Keine passenden Fehler')
    } else if (tab === 'repairs') {
      items.sort((a,b) => Number(a.status === 'Erledigt') - Number(b.status === 'Erledigt') ||
        priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
        (a.target || '9999').localeCompare(b.target || '9999'))
      root.innerHTML = heading('Geplante Reparaturen') + list(items.map(x =>
        row('repair:'+x.id,x.status === 'Erledigt' ? 'Check' : 'Wrench',x.name,
          join(x.status,x.priority,x.target && date(x.target)), x.estimate == null ? '' : eur(x.estimate))),
        'Keine passenden Reparaturen') + '<p>Die geschätzten Materialkosten bleiben getrennt von deinen Ausgaben.</p>'
    } else {
      const byCat = new Map()
      for (const item of items) {
        if (!byCat.has(item.category)) byCat.set(item.category,[])
        byCat.get(item.category).push(row('guide:'+item.id,'Notebook',item.name,join(item.system,item.source)))
      }
      const docs = d.docs.filter(x => ['Werkstatthandbücher','Wartungsunterlagen'].includes(x.category)
        && matches(term,x.name,x.text,x.note))
      root.innerHTML = [...byCat].map(([cat,rows])=>heading(cat)+list(rows)).join('') +
        (docs.length && !filter ? heading('Aus der Fahrzeugakte') +
          list(docs.map(x=>row('viewdoc:'+x.id,'FileText',x.name,x.category))) : '') +
        (!items.length && (!docs.length || filter) ? empty('Notebook','Dein Werkstatthandbuch',
          'Verknüpfe eine Anleitung mit Zeichnungen, Teilen und Unterlagen aus der Fahrzeugakte.') : '')
    }
  }
  draw()
  if (tab === 'fluids') return
  $('#search').oninput = e => {term=e.target.value; draw()}
  $('#workFilter').onchange = e => {filter=e.target.value; draw()}
}
actions.issue = id => {
  const x = getRow('issues',id) || {id:uid(),date:today(),status:'Offen'}
  const related = get().repairs.filter(r => r.issue === x.id)
  modal(id ? 'Fehlerprotokoll' : 'Fehler dokumentieren',
    title(x) + when(x) + pair(field('status','Status',x.status,issueStates),field('code','Fehlercode',x.code)) +
    field('symptoms','Symptome',x.symptoms,'area') + field('measurements','Messwerte',x.measurements,'area') +
    field('cause','Vermutete Ursache',x.cause) + field('measures','Maßnahmen und Ergebnis',x.measures,'area') +
    attachments(x) + (id && !completed(x) && !related.length ?
      btn('repair::'+id,'Reparatur planen','CalendarPlus','btn wide') : '') +
    related.map(r=>row('repair:'+r.id,'Wrench',r.name,r.status)).join('') +
    (related.some(r => !completed(r)) && !completed(x) ?
      '<small>Über die verknüpfte Reparatur abschließen, um ihre Materialien zu übernehmen.</small>' : finish(x)),
    (v,f)=>saveActivity('issues',x,v,f),'Speichern',delKey('issues',id))
}
actions.repair = (id, issueId) => {
  const d = get(), issue = getRow('issues',issueId)
  const x = getRow('repairs',id) || {id:uid(),name:issue?.name || '',issue:issue?.id || '',
    priority:'Normal',status:'Geplant',jobs:[],lines:[]}
  const f = modal('Reparatur planen',title(x) +
    pair(field('priority','Priorität',x.priority,priorities),field('status','Status',x.status,repairStates)) +
    field('target','Geplanter Termin',x.target,'date') +
    field('issue','Fehlerprotokoll',x.issue,options(d.issues.filter(i=>!completed(i) || i.id===x.issue))) +
    (getRow('issues',x.issue) ? link('issue:'+x.issue,'Fehlerprotokoll öffnen') : '') +
    field('guide','Anleitung',x.guide,options(d.guides)) +
    (getRow('guides',x.guide) ? link('guide:'+x.guide,'Anleitung öffnen') : '') +
    field('tools','Benötigtes Werkzeug',x.tools,'area') +
    '<details><summary>Arbeiten im Wartungsplan</summary>' +
    d.plans.map(p=>tick('jobs',p.name,x.jobs.includes(p.id),p.id)).join('') + '</details>' +
    materialPanel() + field('used','Weitere Teile',x.used) +
    field('budget','Materialkosten selbst schätzen (€)',x.budget,'n2','placeholder="Sonst Materialsumme"') +
    tick('shopping','Ausgewählte Produkte zur Einkaufsliste hinzufügen') +
    field('note','Arbeitsschritte und Notizen',x.note,'area') + attachments(x) + finish(x),
    async (v,form) => {
      const {shopping,...fields} = v
      const {lines,parts,sum} = read()
      const jobs = $$('input[name=jobs]:checked',form).map(i=>i.value)
      check(!shopping || (parts.length && parts.every(k=>getRow('parts',k))), 'Für die Einkaufsliste müssen alle Produkte in der Bibliothek vorhanden sein.')
      return saveActivity('repairs',x,{...fields,lines,parts,jobs,estimate:v.budget ?? sum},form,data=>{
        if (shopping) for (const product of data.parts.filter(p=>parts.includes(p.id))) {
          product.shop = true
          product.updated = Date.now()
        }
      })
    },'Speichern',delKey('repairs',id))
  const read = materialEditor(f,linesFor(x,d))
}

export function videoLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
actions.guide = id => {
  const d = get(), x = getRow('guides',id) || {id:uid(),category:'Motor',parts:[]}
  const products = d.parts.filter(p => x.parts.includes(p.id))
  const service = !id ? [] : d.service.filter(s => (x.plan && s.jobs.includes(x.plan)) ||
    s.parts.some(pid=>x.parts.includes(pid)) || d.repairs.some(r=>r.guide === id && r.linkedService === s.id))
  const url = videoLink(x.video)
  modal(id ? 'Anleitung bearbeiten' : 'Neue Anleitung',
    title(x) + field('category','Baugruppe',x.category,cats) +
    field('system','Bereich',x.system,'text','placeholder="z. B. Kühlsystem"') +
    field('source','Quelle und Seitenzahl',x.source) +
    field('steps','Arbeitsschritte',x.steps,'area') +
    field('tools','Werkzeug',x.tools,'area') +
    field('torque','Anzugsdrehmomente mit Bauteil und Einheit',x.torque,'area') +
    field('fill','Füllmengen und Spezifikationen',x.fill,'area') +
    field('note','Eigene Notizen',x.note,'area') +
    field('video','Video oder Webanleitung',x.video,'url','placeholder="https://…"') +
    (url ? '<a class="btn wide" target="_blank" rel="noopener noreferrer" href="' + h(url) +
      '">Externe Anleitung öffnen</a>' : '') +
    heading('Verknüpfungen') +
    field('plan','Wartungsposition',x.plan,options(d.plans)) +
    field('drawing','Explosionszeichnung',x.drawing,options(d.drawings)) +
    (getRow('drawings',x.drawing) ? link('drawing:'+x.drawing,'Zeichnung öffnen') : '') +
    field('related','Dokument aus der Fahrzeugakte',x.related,options(d.docs)) +
    (getRow('docs',x.related) ? link('viewdoc:'+x.related,'Dokument öffnen') : '') +
    '<details><summary>Produkte verknüpfen</summary>' +
    (d.parts.map(p=>tick('parts',join(productName(p),p.num,p.article),x.parts.includes(p.id),p.id)).join('') ||
      '<small>Lege zuerst ein Produkt unter Teile an.</small>') + '</details>' +
    products.map(p=>row('part:'+p.id,'Component',productName(p),join(p.num,p.article))).join('') +
    attachments(x) + (service.length ? heading('Bisherige Arbeiten') + list(service.sort(recent).map(serviceRow)) : ''),
    async (v,f) => {
      check(!v.video || videoLink(v.video),'Bitte einen gültigen HTTPS-Link angeben.')
      const parts = $$('input[name=parts]:checked',f).map(i=>i.value)
      await saveEntry('guides',{...x,...v,parts},f)
    },'Speichern',delKey('guides',id))
}
export function fluidSummary(d) {
  const plans = due(d)
  return fluidJobs.flatMap(id => {
    const plan = plans.find(p=>p.id === id)
    if (!plan) return []
    const info = d.fluids.find(x=>x.plan === id)
    const liquids = plan.last ? linesFor(plan.last,d).filter(l=>l.unit==='l') : []
    const onlyJob = plan.last?.jobs.filter(k=>fluidJobs.includes(k)).length === 1
    const used = liquids.filter(l=>l.forJob === id || (!l.forJob && onlyJob && liquids.length===1))
    return [{plan, info, used, name: id === 'm0' ? 'Motoröl' : plan.name,
      ambiguous: !used.length && liquids.some(l=>!l.forJob)}]
  })
}
function fluidList(d) {
  return heading('Betriebsstoffe') + list(fluidSummary(d).map(({plan,info,used,name,ambiguous}) =>
    row('fluid:'+plan.id,'Droplet',name,join(
      used.map(l=>l.name).join(', ') || (ambiguous ? 'Produkt zuordnen' : info?.current || 'Produkt offen'),
      plan.last ? 'Wechsel '+date(plan.last.date) : 'Wechsel offen',
      remaining(plan) || deadline(plan))))) +
    '<p>Die Angaben folgen dem Serviceheft. Wähle beim Wechsel die passende Wartungsposition aus. Bei mehreren Ölen kannst du jedem Material einen Einsatzbereich zuweisen.</p>'
}
actions.fluid = key => {
  const d = get(), item = fluidSummary(d).find(t=>t.plan.id===key || t.info?.id===key)
  check(item,'Wartungsposition fehlt.')
  const {plan,info,used,name,ambiguous} = item
  const x = info || {id:'fluid-'+plan.id,plan:plan.id,name}
  modal(name,
    heading('Letzter Wechsel') +
    (plan.last ? serviceRow(plan.last) : '<small>Kein Wechsel dokumentiert.</small>') +
    used.map(l=>getRow('parts',l.part) ? row('part:'+l.part,'Droplet',l.name,lineText(l)) :
      '<p>'+h(lineText(l))+'</p>').join('') +
    (ambiguous ? '<p>Im Serviceeintrag den Einsatzbereich des Produkts auswählen.</p>' : '') +
    heading('Nächster Wechsel') + planRow(plan) +
    btn('service::'+plan.id,'Wechsel eintragen','Plus','btn wide') +
    heading('Technische Angaben') +
    field('current','Produkt, falls im Serviceheft nicht erfasst',x.current) +
    field('spec','Vorgeschriebene Spezifikation',x.spec) +
    field('capacity','Füllmenge (l)',x.capacity,'n3') +
    field('source','Quelle und Seitenzahl',x.source) + field('note','Notiz',x.note,'area'),
    async v=>{
      check(v.capacity == null || v.capacity > 0,'Füllmenge muss positiv sein.')
      await change(data=>put(data,'fluids',{...x,...v}))
    },'Speichern',delKey('fluids',info?.id))
}
