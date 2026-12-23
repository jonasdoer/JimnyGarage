import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, fuelStats } from '../js/model.js'
import { evaluateFuel, splitService, consumption } from '../js/insights.js'
import { buildIndex, lookup } from '../js/lookup.js'

test('Teilmengen, gewichteter Dieselpreis, Jahresrechnung und Reparaturgrenzen', () => {
  const d = seed()
  d.fuel = [
    [0,20,true,'01-01','A'],[100,5,false,'01-05','B'],[200,9,true,'01-10','A'],
    [500,24,true,'03-01','B'],[900,24,true,'06-01','A'],
  ].map(([km,l,full,day,station],i)=>({id:String(i),date:'2026-'+day,km,l,full,station,
    kind:'Diesel',cost:l * (station === 'A' ? 1 : 2)})).reverse()
  const s = fuelStats(d), e = evaluateFuel(s)
  assert.equal(e.summer,6)
  assert.equal(e.winter,7)
  assert.equal(e.last,6200/900)
  assert.equal(e.ranked[0].name,'A')
  assert.equal(e.diesel,111/82)
  assert.equal(e.annual,91*365/151)
  const {before,after} = splitService(s.segments,{km:300,date:'2026-02-01'})
  assert.equal(consumption(before),7)
  assert.equal(consumption(after),6)
  assert.equal(consumption([]),null)
  assert.equal(evaluateFuel(fuelStats(seed())).annual,null)
})
test('Suche über Umlaute, Teilenummern, Einkauf, PDF und Zeichnungen', () => {
  const d = seed()
  d.parts.push({id:'a',name:'Ölfilter',num:'F-12',shop:true})
  d.docs.push({id:'b',name:'Rechnung',text:'Dichtring',owner:'a'})
  d.drawings.push({id:'c',name:'Motor',pins:[{name:'Ölfilter'}]})
  const index = buildIndex(d)
  assert.equal(lookup(index,'Einkauf olfilter F12')[0].action,'part:a')
  assert.equal(lookup(index,'Dichtring Ölfilter')[0].action,'viewdoc:b')
  assert.equal(lookup(index,'Motor Ölfilter')[0].action,'drawing:c')
})
import { videoLink, fluidSummary } from '../js/workshop.js'
import { conditionHistory } from '../js/condition.js'
import { validation } from '../js/backup.js'
import { shared, reconcile } from '../js/merge.js'
import { fileOf, decode } from '../js/database.js'

test('Mehrere Öle im selben Service bleiben eindeutig zugeordnet', () => {
  const d=seed()
  const line = { name:'Öl A',part:'a',unit:'l',price:5,qty:2,num:'' }
  d.service.push({id:'s',name:'Ölwechsel',date:'2026-01-01',km:1250,jobs:['m5','m6'],
    category:'Wartung',parts:['a','b'],lines:[line,{...line,name:'Öl B',part:'b'}]})
  const gear=()=>fluidSummary(d).find(x=>x.plan.id==='m5')
  assert.equal(gear().ambiguous,true)
  line.forJob='m5'
  assert.equal(gear().used.length,1)
  assert.equal(gear().used[0].name,'Öl A')
  assert.equal(gear().plan.last.km,1250)
  validation(d,new Map())
})
test('Fotovergleich ordnet nur Bilder derselben Fahrzeugstelle nach Datum',()=>{
  const d=seed()
  d.checks=['Rahmen','Schweller','Rahmen'].map((name,i)=>({name,id:'x'+i,date:'2026-02-0'+(i+1)}))
  d.docs=d.checks.map((x,i)=>({file:'image'+i,owner:x.id,type:'image/png'}))
  d.docs.push({file:'pdf',owner:'x2',type:'application/pdf'})
  assert.deepEqual(conditionHistory(d,'rahmen').photos.map(p=>p.photo.file),['image2','image0'])
})
test('Bestehenden Stand ergänzen und Werkstatt auf zwei Geräten abgleichen',()=>{
  const old=seed()
  for (const k of ['issues','guides','checks','fluids','repairs']) delete old[k]
  const local=validation(structuredClone(old),new Map())
  local.issues.push({id:'a',name:'Test',date:'2026-06-07'})
  const other=seed()
  other.issues.push({id:'b',name:'Test 2',date:'2026-06-08'})
  const {result,conflicts}=reconcile(shared(old),shared(local),shared(other))
  assert.equal(conflicts.length,0)
  assert.equal(result.issues.length,2)
  assert.equal(result.checks.length,0)
  local.repairs.push({name:'Test',id:'r',jobs:[],parts:[],target:'2026-14-10'})
  assert.throws(()=>validation(local,new Map()))
})
test('Werkstattmedien in Sicherungen und HTTPS-Verweise',()=>{
  assert.equal(videoLink('https://example.org/film'),'https://example.org/film')
  assert.equal(videoLink('data:text/html,test'),'')
  assert.equal(fileOf(new File(['x'],'aufnahme.mov')).type,'video/quicktime')
  assert.equal(decode('data:video/mp4;base64,QQ==').type,'video/mp4')
})
