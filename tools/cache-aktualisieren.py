# Nach einer Änderung am Anwendungscode vor dem Upload ausführen.
from pathlib import Path
import json,hashlib
d=Path(__file__).resolve().parents[1]
names=['./'+x.relative_to(d).as_posix()for x in sorted([d/'index.html',d/'manifest.webmanifest']+[p for group in ('js','css','assets','libraries') for p in (d/group).rglob('*')])if x.is_file()and x.suffix in ('.html','.webmanifest','.png','.svg','.css','.js','.gz','.mjs','.pfb','.ttf')and x.name!='service-worker.js'and 'tests' not in x.parts]
digest=hashlib.sha256(b''.join((d/x).read_bytes() for x in names)).hexdigest()[:16]
(d/'service-worker.js').write_text("""// Geänderte Dateien erfordern eine neue Versionskennung.
const PREFIX='jimny:'+self.registration.scope+':'
const CACHE=PREFIX+'"""+digest+"""'
const FILES="""+json.dumps(names,indent=2)+"""
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(CACHE)
 await store.addAll(FILES.map(url=>new Request(url,{cache:'reload'})))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 event.respondWith((async()=>{
  const store=await caches.open(CACHE)
  const found=await store.match(req.mode==='navigate'?'./index.html':req,{ignoreSearch:true})
  return found||fetch(req)
 })())
})
""")
