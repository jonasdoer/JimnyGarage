import { get, change, doc, put, readFile } from './database.js'
import { check, today, uid, recent, clean } from './model.js'
import { $, $$, h, field, pair, modal, getRow, actions, pages, date, km, header, heading, row,
  btn, uploads, delKey, empty, run, opts, refresh } from './ui.js'
import { attached, imageIn } from './documents.js'

const areas = ['Rahmen','Schweller links','Schweller rechts','Radkasten vorne links','Radkasten vorne rechts',
  'Radkasten hinten links','Radkasten hinten rechts','Karosserieaufnahmen','Kofferraumboden','Unterboden']
const states = ['Unauffällig','Beobachten','Rost sichtbar','Behandelt','Nachkontrolle']
export function conditionHistory(d, spot) {
  const entries = d.checks.filter(x => clean(x.name) === clean(spot)).sort(recent)
  const photos = entries.flatMap(x => d.docs
    .filter(p=>p.owner===x.id && p.file && p.type?.startsWith('image/'))
    .map((photo,i)=>({ photo, x, label: date(x.date) + ' · Bild ' + (i+1) })))
  return { entries, photos }
}
let area = ''
function locations(d) {
  return [...new Set([...d.checks.map(x=>x.name),...areas])]
}
pages.condition = () => {
  const d = get()
  if (!locations(d).includes(area)) area = d.checks.slice().sort(recent)[0]?.name || areas[0]
  const { entries, photos } = conditionHistory(d,area)
  const choices = photos.map(p=>[p.photo.id,p.label])
  const column = (label, item, id) => '<section>' +
    field('',label,item.photo.id,choices,'id="'+id+'"') +
    '<button type="button" class="photoBox" aria-label="Foto öffnen"></button>' +
    '<small></small></section>'
  return header('Zustand & Rost','Fotoprotokoll nach Fahrzeugstelle','','workshop') +
    '<div class="bar"><select aria-label="Fahrzeugstelle" id="area">' +
    opts(locations(d),area) + '</select>' + btn('condition','Neuer Eintrag','Camera','btn primary') + '</div>' +
    (photos.length >= 2 ? heading('Fotovergleich') + '<div class="pair comparison">' +
      column('Früher',photos.at(-1),'earlier') + column('Später',photos[0],'later') +
      '</div><p>Foto antippen, um Details zu vergrößern.</p>' : '') +
    heading('Verlauf · '+area) +
    (entries.length ? '<div class="card">' + entries.map(x=>row('condition:'+x.id,'Camera',date(x.date) +
      (x.km == null ? '' : ' · '+km(x.km)),[x.status,x.note].filter(Boolean).join(' · '),
      photos.filter(p=>p.x.id===x.id).length + ' Bilder')).join('') +
      '</div>' + (photos.length < 2 ? '<p>Ab zwei Fotos kannst du die Aufnahmen dieser Stelle vergleichen.</p>' : '') :
     empty('Camera','Erste Aufnahme','Fotografiere die Stelle möglichst immer aus derselben Perspektive. Im Eintrag kannst du auch eine eigene Stelle benennen.'))
}
export function conditionSetup() {
  $('#area').onchange = e=>{area=e.target.value;refresh()}
  const {photos} = conditionHistory(get(),area)
  for (const select of $$('.comparison select')) {
    const section = select.closest('section')
    const box = $('.photoBox',section)
    select.onchange = () => run(async()=>{
      const {x,photo} = photos.find(i=>i.photo.id === select.value)
      box.replaceChildren()
      box.dataset.a = 'viewdoc:'+photo.id
      $('small',section).textContent=[x.status,x.note].filter(Boolean).join(' · ')
      const blob = await readFile(photo.file)
      if (box.isConnected && select.value===photo.id) imageIn(box,blob)
    })
    select.onchange()
  }
}
actions.condition = id => {
  const d = get(), x = getRow('checks',id) || {id:uid(),name:area,date:today()}
  modal(id ? 'Zustand bearbeiten' : 'Zustand dokumentieren',
    field('name','Fahrzeugstelle',x.name,'text','required list="spots"') +
    '<datalist id="spots">' + locations(d).map(s=>'<option value="'+h(s)+'">').join('') + '</datalist>' +
    pair(field('date','Datum',x.date,'date','required'),field('km','Kilometerstand',x.km,'n0')) +
    field('status','Zustand',x.status,states) +
    field('note','Beobachtung',x.note,'area') + field('treatment','Maßnahmen',x.treatment,'area') +
    attached(x.id) + uploads('images','Fotos aufnehmen oder auswählen',true,'image/*'),
    async(v,f)=>{
      const files = new Map()
      await change(data=>{
        put(data,'checks',{...x,...v})
        for (const file of f.elements.images.files) {
          const image = doc(data,files,file,'Zustand & Rost',x.id,v.date,v.name + ' · ' + date(v.date))
          check(image.type.startsWith('image/'),'Bitte ein Foto auswählen.')
        }
      },files)
      area = v.name
    },'Speichern',delKey('checks',id))
}
