/** Local, recoverable clinical-data cleanup. Never touches provider keys or billing. */
import {clearCaseTransfers} from './case-session.ts';
export const RESET_KEY='concilium-clinical-reset-v1';
const BACKUPS='concilium-clean-backups-v1';
const TARGETS=['concilium-casebook-v1','concilium-file-inbox-v1','MedicalLibraryDB'];
type StoreCopy={name:string;keys:IDBValidKey[];values:unknown[]};
type DatabaseCopy={name:string;stores:StoreCopy[]};
type Backup={id:string;created:string;databases:DatabaseCopy[];session:Array<[string,string]>};
function epoch(){try{return localStorage.getItem(RESET_KEY)??'';}catch{return '';}}
const loadedEpoch=epoch();
export function assertWorkspaceCurrent(){if(typeof window!=='undefined'&&epoch()!==loadedEpoch)throw Error('workspace_was_reset');}
function result<T>(r:IDBRequest<T>):Promise<T>{return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
function done(t:IDBTransaction){return new Promise<void>((ok,no)=>{t.oncomplete=()=>ok();t.onabort=()=>no(t.error??Error('transaction_aborted'));t.onerror=()=>no(t.error);});}
async function open(name:string){const r=name===BACKUPS?indexedDB.open(name,2):indexedDB.open(name);if(name===BACKUPS)r.onupgradeneeded=()=>{const store=r.result.objectStoreNames.contains('backups')?r.transaction!.objectStore('backups'):r.result.createObjectStore('backups',{keyPath:'id'});if(!store.indexNames.contains('created'))store.createIndex('created','created');};return result(r);}
async function snapshot(name:string):Promise<DatabaseCopy>{
 const db=await open(name);try{
  const names=Array.from(db.objectStoreNames);if(!names.length)return {name,stores:[]};
  const tx=db.transaction(names);const complete=done(tx);
  const stores=await Promise.all(names.map(async name=>{const s=tx.objectStore(name);const [keys,values]=await Promise.all([result(s.getAllKeys()),result(s.getAll())]);return {name,keys,values};}));
  await complete;return {name,stores};
 }finally{db.close();}
}
export async function latestCleanBackup():Promise<Backup|null>{const db=await open(BACKUPS);try{const cursor=await result(db.transaction('backups').objectStore('backups').index('created').openCursor(null,'prev'));return cursor?.value as Backup??null;}finally{db.close();}}
export async function cleanWorkspace(storage:Storage=sessionStorage){
 if(!indexedDB.databases)throw Error('database_inventory_unavailable');
 const names=(await indexedDB.databases()).map(x=>x.name);
 // Freeze stale pages BEFORE the snapshots. Storage listeners detach their in-memory context.
 localStorage.setItem(RESET_KEY,crypto.randomUUID());
 const databases=await Promise.all(TARGETS.filter(name=>names.includes(name)).map(snapshot));
 const clinicalCount=databases.reduce((n,d)=>n+d.stores.filter(s=>d.name!=='concilium-casebook-v1'||s.name==='cases'||s.name==='settings').reduce((n,s)=>n+(d.name==='concilium-casebook-v1'&&s.name==='settings'?s.values.filter(x=>(x as {id?:string}).id?.startsWith('draft:')).length:s.keys.length),0),0);
 if(!clinicalCount){const previous=await latestCleanBackup();if(previous)return previous.id;throw Error('workspace_empty');}
 const session=Array.from({length:storage.length},(_,i)=>storage.key(i)).filter((x):x is string=>Boolean(x)&&/^(?:doctor-opus-(?:copilot-consult|consult-case-draft|guided-tour|phone-)|consilium-guideline-topic|concilium-phone-)/.test(x!)).map(key=>[key,storage.getItem(key)!] as [string,string]);
 const backup:Backup={id:crypto.randomUUID(),created:new Date().toISOString(),databases,session};
 const db=await open(BACKUPS);try{const tx=db.transaction('backups','readwrite');const completion=done(tx);tx.objectStore('backups').add(backup);await completion;}finally{db.close();}
 // Backup is durable before ANY clinical record is cleared. Keep encryption metadata intact.
 for(const copy of databases){const db=await open(copy.name);try{
  const names=copy.stores.map(s=>s.name).filter(name=>copy.name!=='concilium-casebook-v1'||name==='cases'||name==='settings');if(!names.length)continue;
  const tx=db.transaction(names,'readwrite');const completion=done(tx);for(const name of names){if(copy.name==='concilium-casebook-v1'&&name==='settings'){for(const key of copy.stores.find(s=>s.name==='settings')?.keys??[])if(typeof key==='string'&&key.startsWith('draft:'))tx.objectStore(name).delete(key);}else tx.objectStore(name).clear();}await completion;
 }finally{db.close();}}
 clearCaseTransfers(storage);
 for(const key of Array.from({length:storage.length},(_,i)=>storage.key(i)))if(key&&/^(?:concilium-phone-|doctor-opus-phone-)/.test(key))storage.removeItem(key);
 return backup.id;
}
export async function restoreCleanBackup(){
 const backup=await latestCleanBackup();if(!backup)throw Error('backup_not_found');
 // Encryption settings must still match. Restore adds missing records, never overwrites new work.
 for(const copy of backup.databases)if(copy.name==='concilium-casebook-v1'){
  const current=await snapshot(copy.name);const meta=(d:DatabaseCopy)=>d.stores.find(s=>s.name==='settings')?.values.find(x=>(x as {id?:string}).id==='vault');
  if(JSON.stringify(meta(current))!==JSON.stringify(meta(copy)))throw Error('vault_meta_changed');
 }
 localStorage.setItem(RESET_KEY,crypto.randomUUID());
 for(const copy of backup.databases){const db=await open(copy.name);try{
  const stores=copy.stores.filter(s=>copy.name!=='concilium-casebook-v1'||s.name==='cases'||s.name==='settings');if(!stores.length)continue;
  const tx=db.transaction(stores.map(s=>s.name),'readwrite');const completion=done(tx);
  for(const s of stores){const target=tx.objectStore(s.name);s.values.forEach((value,i)=>{if(copy.name==='concilium-casebook-v1'&&s.name==='settings'&&!(typeof s.keys[i]==='string'&&String(s.keys[i]).startsWith('draft:')))return;const exists=target.getKey(s.keys[i]);exists.onsuccess=()=>{if(exists.result===undefined){if(target.keyPath===null)target.add(value,s.keys[i]);else target.add(value);}};});}
  await completion;
 }finally{db.close();}}
 // Do not restore stale handoffs or URLs: only durable documents/cases are restored.
 return backup.id;
}
