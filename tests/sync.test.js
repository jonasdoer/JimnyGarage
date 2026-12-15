import test from 'node:test'
import assert from 'node:assert/strict'
import {seed} from '../js/model.js'
import {shared,reconcile,equal,localize} from '../js/merge.js'
import {verify} from '../js/drive.js'
const initial=shared(seed())
test('Zwei getrennte Einträge und verschiedene Fahrzeugfelder bleiben erhalten',()=>{
 const a=shared(seed()),b=shared(seed())
 a.vehicle.make='A'
 b.vehicle.oil='B'
 a.records=[{id:'a',km:1}]
 b.records=[{id:'b',km:2}]
 const {result,conflicts}=reconcile(null,a,b)
 assert.equal(conflicts.length,0)
 assert.equal(result.vehicle.oil,'B')
 assert.equal(result.vehicle.make,'A')
 assert.equal(result.records.length,2)
 assert.ok(equal(result,reconcile(b,result,b).result))
})
test('Löschen gegen Bearbeiten erzeugt einen auflösbaren Konflikt',()=>{
 const a=structuredClone(initial),b=structuredClone(initial)
 a.plans.shift()
 b.plans[0].name='B'
 const {conflicts}=reconcile(initial,a,b)
 assert.equal(conflicts.length,1)
 for(const [side,expected] of [['local',a],['remote',b]]){
  const merged=reconcile(initial,a,b,new Map([[conflicts[0].key,side]]))
  assert.equal(merged.conflicts.length,0)
  assert.ok(equal(merged.result,expected))
 }
 assert.ok(equal(reconcile(initial,initial,a).result,a))
})
test('Sicherungsdatum und Revision bleiben gerätebezogen',()=>{
 const a=seed()
 a.settings.lastBackup='2026-04-04'
 assert.ok(equal(shared(a),initial))
 assert.equal(localize(initial,a).settings.lastBackup,'2026-04-04')
 assert.ok(!('rev' in shared(a)))
})
test('Nur echte Apps-Script-Adressen mit gültigem Schlüsselformat zulassen',()=>{
 const key='1'.repeat(64),url='https://script.google.com/macros/s/abcdefghijklm/exec'
 verify({key,url})
 for(const bad of [url+'/test',url.replace('.com/','.com.example/'),url+'?x=3',url.replace('https','http')])assert.throws(()=>verify({key,url:bad}))
 assert.throws(()=>verify({key:'',url}))
})
