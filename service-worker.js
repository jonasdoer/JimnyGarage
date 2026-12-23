// Geänderte Dateien erfordern eine neue Versionskennung.
const PREFIX='jimny:'+self.registration.scope+':'
const CACHE=PREFIX+'1.4-workshop-01'
const FILES=[
  "./assets/fonts/FoxitDingbats.pfb",
  "./assets/fonts/FoxitFixed.pfb",
  "./assets/fonts/FoxitFixedBold.pfb",
  "./assets/fonts/FoxitFixedBoldItalic.pfb",
  "./assets/fonts/FoxitFixedItalic.pfb",
  "./assets/fonts/FoxitSerif.pfb",
  "./assets/fonts/FoxitSerifBold.pfb",
  "./assets/fonts/FoxitSerifBoldItalic.pfb",
  "./assets/fonts/FoxitSerifItalic.pfb",
  "./assets/fonts/FoxitSymbol.pfb",
  "./assets/fonts/LiberationSans-Bold.ttf",
  "./assets/fonts/LiberationSans-BoldItalic.ttf",
  "./assets/fonts/LiberationSans-Italic.ttf",
  "./assets/fonts/LiberationSans-Regular.ttf",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/jimny-1024.png",
  "./assets/icons/jimny-192.png",
  "./assets/icons/jimny-512.png",
  "./assets/icons/jimny.svg",
  "./assets/icons/maskable-512.png",
  "./assets/images/contours.svg",
  "./assets/images/mark.svg",
  "./css/style.css",
  "./index.html",
  "./js/app.js",
  "./js/backup.js",
  "./js/dashboard.js",
  "./js/database.js",
  "./js/documents.js",
  "./js/drive.js",
  "./js/fuel-csv.js",
  "./js/fuel.js",
  "./js/insights.js",
  "./js/lookup.js",
  "./js/workshop.js",
  "./js/condition.js",
  "./js/icons.js",
  "./js/maintenance.js",
  "./js/materials.js",
  "./js/merge.js",
  "./js/model.js",
  "./js/ocr.js",
  "./js/parts.js",
  "./js/server.js",
  "./js/statistics.js",
  "./js/sync.js",
  "./js/ui.js",
  "./libraries/deu.traineddata.gz",
  "./libraries/fflate.js",
  "./libraries/jspdf.umd.min.js",
  "./libraries/pdf.min.mjs",
  "./libraries/pdf.worker.min.mjs",
  "./libraries/tesseract-core-lstm.wasm.js",
  "./libraries/tesseract.min.js",
  "./libraries/worker.min.js",
  "./manifest.webmanifest"
]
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
