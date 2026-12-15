// Diese Vorlage wird erst im Browser an die eigene Garage gebunden.
export const template = String.raw`// Jimny Garage · Google Apps Script, V8
// In einem eigenen privaten Projekt speichern. Den Funktionsnamen einrichten auswählen und einmal ausführen.
const JG_AUTH = 'AUTH_DIGEST';
function einrichten(){
 if(!/^[a-f0-9]{64}$/.test(JG_AUTH))throw Error('Den personalisierten Code aus der App kopieren.');
 const lock=LockService.getScriptLock();
 lock.waitLock(15000);
 try{
  const db=PropertiesService.getScriptProperties();
  if(db.getProperty('state'))return;
  const dir=DriveApp.createFolder('Jimny Garage · Sync');
  const ids=['A','B'].map(n=>dir.createFile('Garage-'+n+'.enc','-').getId());
  db.setProperty('state',JSON.stringify({folder:dir.getId(),ids:ids,rev:0}));
 }finally{lock.releaseLock()}
}
function doGet(){
 return ContentService.createTextOutput('Jimny Garage · Verbindung über die App herstellen.');
}
function doPost(e){
 const reply=o=>ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
 try{
  const q=JSON.parse(e.postData.contents);
  if(!/^[a-f0-9]{64}$/.test(q.auth))return reply({error:'auth'});
  const hash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,q.auth)
   .map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
  if(hash!==JG_AUTH)return reply({error:'auth'});
  const props=PropertiesService.getScriptProperties();
  const read=()=>JSON.parse(props.getProperty('state')||'null');
  const s=read();
  if(!s)return reply({error:'setup'});
  if(q.op==='head'&&(q.rev===s.rev||!s.rev))return reply({rev:s.rev});
  if(q.op==='block'||q.op==='read'){
   if(!/^[a-f0-9]{32}$/.test(q.id))return reply({error:'format'});
   const dir=DriveApp.getFolderById(s.folder);
   const name=q.id+'.enc';
   const files=dir.getFilesByName(name);
   if(q.op==='read'){
    if(!files.hasNext())return reply({error:'missing'});
    return reply({data:files.next().getBlob().getDataAsString()});
   }
   if(!valid_(q.data))return reply({error:'size'});
   if(files.hasNext())return reply({error:'collision'});
   dir.createFile(name,q.data);
   return reply({ok:true});
  }
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(15000))return reply({error:'busy'});
  try{
   const fresh=read();
   if(q.op==='head')return reply({rev:fresh.rev,data:DriveApp.getFileById(fresh.ids[fresh.rev%2]).getBlob().getDataAsString()});
   if(q.op!=='commit'||!valid_(q.data))return reply({error:'size'});
   if(q.rev!==fresh.rev)return reply({error:'stale'});
   fresh.rev++;
   DriveApp.getFileById(fresh.ids[fresh.rev%2]).setContent(q.data);
   props.setProperty('state',JSON.stringify(fresh));
   return reply({rev:fresh.rev});
  }finally{lock.releaseLock()}
 }catch(_){return reply({error:'drive'})}
}
function valid_(s){
 return typeof s==='string'&&s.length>36&&s.length<=8000000&&!/[^A-Za-z0-9+\/=]/.test(s);
}`
