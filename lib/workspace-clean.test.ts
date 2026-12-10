import assert from 'node:assert/strict';
import test from 'node:test';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {cleanWorkspace,restoreCleanBackup,latestCleanBackup,assertWorkspaceCurrent} from './workspace-clean.ts';
const storage=()=>{const map=new Map<string,string>();return {get length(){return map.size;},getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);},clear:()=>map.clear(),key:(i:number)=>[...map.keys()][i]??null} satisfies Storage;};
async function open(name:string){return new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('records',{keyPath:'id'});};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function put(db:IDBDatabase,store:string,value:unknown){await new Promise<void>((ok,no)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>ok();tx.onabort=()=>no(tx.error);});}
async function values(db:IDBDatabase,store:string){return new Promise<any[]>((ok,no)=>{const r=db.transaction(store).objectStore(store).getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
test('recoverable cleanup archives cases/documents, keeps keys, blocks stale pages and restores without overwriting new records',async()=>{
 Object.defineProperty(globalThis,'indexedDB',{value:new IDBFactory(),configurable:true});const local=storage(),session=storage();Object.defineProperty(globalThis,'localStorage',{value:local,configurable:true});
 local.setItem('provider-key','keep');session.setItem('doctor-opus-consult-case-draft-v1','{"caseId":"old"}');session.setItem('preference','keep');
 const r=indexedDB.open('concilium-casebook-v1',2);r.onupgradeneeded=()=>{r.result.createObjectStore('cases',{keyPath:'id'});r.result.createObjectStore('settings',{keyPath:'id'});};
 const cases=await new Promise<IDBDatabase>((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 await put(cases,'cases',{id:'old',context:'synthetic only'});await put(cases,'settings',{id:'vault',check:{data:'ciphertext-only'}});
 const library=await open('MedicalLibraryDB');await put(library,'records',{id:'file',blob:new Blob(['synthetic document'])});
 await put(cases,'settings',{id:'draft:consult',value:{text:'SYNTHETIC DRAFT'}});await put(cases,'settings',{id:'draft:protocol',value:{text:'SYNTHETIC PROTOCOL'}});
 const backupId=await cleanWorkspace(session);
 assert.equal((await values(cases,'cases')).length,0);assert.equal((await values(library,'records')).length,0);assert.equal((await values(cases,'settings')).length,1);
 assert.equal(local.getItem('provider-key'),'keep');assert.equal(session.getItem('preference'),'keep');assert.equal(session.getItem('doctor-opus-consult-case-draft-v1'),null);
 assert.equal((await latestCleanBackup())?.id,backupId);assert.equal(await cleanWorkspace(session),backupId);
 await put(cases,'cases',{id:'new',context:'keep new work'});await put(cases,'settings',{id:'draft:consult',value:{text:'NEW WORK'}});await restoreCleanBackup();
 assert.equal((await values(cases,'settings')).find(x=>x.id==='draft:consult')?.value.text,'NEW WORK');assert.equal((await values(cases,'settings')).find(x=>x.id==='draft:protocol')?.value.text,'SYNTHETIC PROTOCOL');
 assert.deepEqual((await values(cases,'cases')).map(x=>x.id).sort(),['new','old']);assert.equal(await (await values(library,'records'))[0].blob.text(),'synthetic document');
 Object.defineProperty(globalThis,'window',{value:{},configurable:true});assert.throws(()=>assertWorkspaceCurrent(),/workspace_was_reset/);Reflect.deleteProperty(globalThis,'window');
 cases.close();library.close();
});
test('failed backup does not clear active data',async()=>{
 Object.defineProperty(globalThis,'indexedDB',{value:new IDBFactory(),configurable:true});Object.defineProperty(globalThis,'localStorage',{value:storage(),configurable:true});
 const db=await open('MedicalLibraryDB');await put(db,'records',{id:'keep',text:'synthetic'});
 const original=IDBObjectStore.prototype.add;
 IDBObjectStore.prototype.add=function(...args:Parameters<IDBObjectStore['add']>){if(this.name==='backups')throw new Error('quota');return original.apply(this,args);};
 try{await assert.rejects(()=>cleanWorkspace(storage()),/quota/);assert.equal((await values(db,'records')).length,1);}finally{IDBObjectStore.prototype.add=original;db.close();}
});
