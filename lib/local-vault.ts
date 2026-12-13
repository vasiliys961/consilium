import {assertWorkspaceCurrent} from './workspace-clean.ts';
import {createVaultKey,checkVaultKey,seal,unseal,validMeta,type Sealed,type VaultMeta} from './vault-crypto.ts';
import {notifyCaseLifecycle} from './case-session.ts';
import type {ClinicalCase} from './casebook.ts';

type SealedCase={id:string;sealed:Sealed;status?:'active'|'closed';deletedAt?:string};
type StoredCase=ClinicalCase|SealedCase;
type StoredDraft={id:string;revision?:string;value?:unknown;sealed?:Sealed};
type Revision={id:'revision';value:string};
let session:{key:CryptoKey;check:string}|null=null;
const flushers=new Set<()=>Promise<void>>();

export function registerVaultFlush(fn:()=>Promise<void>){
 flushers.add(fn);
 return()=>{flushers.delete(fn);};
}
export async function flushVault(){for(const fn of flushers)await fn();}
export function lockVault(){session=null;}

export function vaultDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  assertWorkspaceCurrent();
  const request=indexedDB.open('concilium-casebook-v1',2);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains('cases'))db.createObjectStore('cases',{keyPath:'id'});
   if(!db.objectStoreNames.contains('settings'))db.createObjectStore('settings',{keyPath:'id'});
  };
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Закройте старые вкладки Concilium и повторите.'));
 });
}

function readRequest<T>(request:IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}

async function readMeta():Promise<VaultMeta|undefined>{
 const db=await vaultDatabase();
 try{return await readRequest(db.transaction('settings').objectStore('settings').get('vault'));}
 finally{db.close();}
}

async function readSnapshot(includeDrafts=false,prefixes?:readonly string[]){
 const db=await vaultDatabase();
 try{
  const tx=db.transaction(['cases','settings']);
  const settings=tx.objectStore('settings');
  const [meta,revision,records,settingsRecords]=await Promise.all([
   readRequest<VaultMeta|undefined>(settings.get('vault')),
   readRequest<Revision|undefined>(settings.get('revision')),
   prefixes?Promise.resolve([] as StoredCase[]):readRequest<StoredCase[]>(tx.objectStore('cases').getAll()),
   includeDrafts?(prefixes?Promise.all(prefixes.map(prefix=>readRequest<StoredDraft[]>(settings.getAll(IDBKeyRange.bound('draft:'+prefix,'draft:'+prefix+'\uffff'))))).then(groups=>[...new Map(groups.flat().map(record=>[record.id,record])).values()]):readRequest<StoredDraft[]>(settings.getAll())):Promise.resolve([] as StoredDraft[]),
  ]);
  return {meta,revision:revision?.value,records,drafts:settingsRecords.filter(x=>x.id.startsWith('draft:'))};
 }finally{db.close();}
}

function unlockedKey(meta:VaultMeta){
 if(!session||session.check!==meta.check.data)throw Error('Хранилище заблокировано. Откройте его паролем.');
 return session.key;
}

export async function vaultStatus(){
 const meta=await readMeta();
 return {configured:Boolean(meta),open:Boolean(meta&&session?.check===meta.check.data)};
}

async function updateStorage(change:(tx:IDBTransaction,meta:VaultMeta|undefined,revision:string|undefined)=>void){
 const db=await vaultDatabase();
 try{
  await new Promise<void>((resolve,reject)=>{
   assertWorkspaceCurrent();
   const tx=db.transaction(['cases','settings'],'readwrite');
   const settings=tx.objectStore('settings');
   tx.oncomplete=()=>resolve();
   tx.onabort=()=>reject(tx.error??Error('Сохранение отменено.'));
   const metaRequest=settings.get('vault') as IDBRequest<VaultMeta|undefined>;
   const revisionRequest=settings.get('revision') as IDBRequest<Revision|undefined>;
   let completed=0;
   const ready=()=>{
    if(++completed!==2)return;
    try{assertWorkspaceCurrent();change(tx,metaRequest.result,revisionRequest.result?.value);settings.put({id:'revision',value:crypto.randomUUID()});}
    catch(error){tx.abort();reject(error);}
   };
   metaRequest.onsuccess=ready;revisionRequest.onsuccess=ready;
  });
 }finally{db.close();}
}

async function commit(snapshot:Awaited<ReturnType<typeof readSnapshot>>,meta:VaultMeta,records:SealedCase[],active:CryptoKey,drafts:StoredDraft[]=[]){
 await updateStorage((tx,latestMeta,latestRevision)=>{
  // Encryption runs outside IndexedDB. Reject a stale snapshot so another tab's edits are preserved.
  if(latestRevision!==snapshot.revision||latestMeta?.check.data!==snapshot.meta?.check.data)
   throw Error('Случаи изменились в другой вкладке. Повторите действие.');
  if(latestMeta&&unlockedKey(latestMeta)!==active)throw Error('Хранилище заблокировано.');
  tx.objectStore('settings').put(meta);
  for(const draft of drafts)tx.objectStore('settings').put(draft);
  const cases=tx.objectStore('cases');
  for(const value of records)cases.put(value);
 });
}

async function readCase(record:StoredCase,active?:CryptoKey):Promise<ClinicalCase>{
 if('sealed' in record){
  if(!active)throw Error('Для зашифрованных случаев требуется пароль.');
  return unseal<ClinicalCase>(active,record.sealed,'case:'+record.id);
 }
 if(active)throw Error('Запись не зашифрована.');
 return record;
}

async function encryptCase(active:CryptoKey,value:ClinicalCase):Promise<SealedCase>{
 return {id:value.id,status:value.status,deletedAt:value.deletedAt,sealed:await seal(active,value,'case:'+value.id)};
}

export async function createLocalVault(password:string){
 await flushVault();
 const snapshot=await readSnapshot(true);
 if(snapshot.meta)throw Error('Хранилище уже существует.');
 const {key,meta}=await createVaultKey(password);
 const records=await Promise.all(snapshot.records.map(async value=>encryptCase(key,await readCase(value))));
 const drafts=await Promise.all(snapshot.drafts.map(async value=>({id:value.id,revision:value.revision,sealed:await seal(key,value.value,value.id)})));
 await commit(snapshot,meta,records,key,drafts);
 session={key,check:meta.check.data};
 // Browser-only storage persistence. The vault can also be tested in Node
 // without a navigator object; keys and records remain browser-local.
 if(typeof navigator!=='undefined')void navigator.storage?.persist?.().catch(()=>false);
}

export async function openLocalVault(password:string){
 const meta=await readMeta();
 if(!meta)throw Error('Сначала включите защиту хранилища.');
 session={key:await checkVaultKey(password,meta),check:meta.check.data};
}

export async function readVaultCases():Promise<ClinicalCase[]>{
 const {meta,records}=await readSnapshot();
 const active=meta?unlockedKey(meta):undefined;
 return Promise.all(records.map(value=>readCase(value,active)));
}

/** Decrypt one requested case, not the entire vault on each editor autosave. */
export async function readVaultCaseById(id:string):Promise<ClinicalCase|undefined>{
 const db=await vaultDatabase();
 try{
  const tx=db.transaction(['cases','settings']);
  const [meta,record]=await Promise.all([
   readRequest<VaultMeta|undefined>(tx.objectStore('settings').get('vault')),
   readRequest<StoredCase|undefined>(tx.objectStore('cases').get(id)),
  ]);
  return record?readCase(record,meta?unlockedKey(meta):undefined):undefined;
 }finally{db.close();}
}

export async function writeVaultCase(value:ClinicalCase,remove=false,allowInactive=false){
 const meta=await readMeta();
 const active=meta?unlockedKey(meta):undefined;
 const record=remove?null:active?await encryptCase(active,value):value;
 let inactive=false;
 await updateStorage((tx,latestMeta)=>{
  if(latestMeta?.check.data!==meta?.check.data)
   throw Error('Защита хранилища изменилась. Откройте эту страницу заново.');
  if(latestMeta&&unlockedKey(latestMeta)!==active)throw Error('Хранилище заблокировано.');
  const store=tx.objectStore('cases');
  if(!record){store.delete(value.id);return;}
  // Check lifecycle inside the SAME write transaction, after any other tab's commit.
  const previous=store.get(value.id) as IDBRequest<StoredCase|undefined>;
  previous.onsuccess=()=>{
   if(!allowInactive&&previous.result&&(previous.result.deletedAt||previous.result.status==='closed')){
    inactive=true;tx.abort();return;
   }
   store.put(record);
  };
 }).catch(error=>{if(inactive)throw Error('case_not_active');throw error;});
 if(remove||value.deletedAt||value.status==='closed'){
  notifyCaseLifecycle(remove?{...value,deletedAt:new Date().toISOString()}:value);
 }
}

/** Import a single encrypted portable case without ever overwriting an existing ID.
 * IndexedDB.add rejects duplicates atomically, including races between tabs. */
export async function insertVaultCaseIfAbsent(value:ClinicalCase):Promise<void>{
 const meta=await readMeta();
 const active=meta?unlockedKey(meta):undefined;
 const record:StoredCase=active?await encryptCase(active,value):value;
 await updateStorage((tx,latestMeta)=>{
  if(latestMeta?.check.data!==meta?.check.data)
   throw Error('Режим защиты хранилища изменился. Откройте его снова.');
  if(latestMeta&&unlockedKey(latestMeta)!==active)
   throw Error('Хранилище заблокировано.');
  // Never use put(): add() aborts the whole transaction on a colliding ID.
  tx.objectStore('cases').add(record);
 });
}

export async function exportVault():Promise<string>{
 await flushVault();
 const {meta,records,drafts}=await readSnapshot(true);
 if(!meta)throw Error('Сначала включите защиту хранилища.');
 unlockedKey(meta);
 return JSON.stringify({schema:'concilium-encrypted-backup/v1',meta,records,drafts});
}

export async function restoreVault(text:string,password:string):Promise<number>{
 if(text.length>150_000_000)throw Error('Резервная копия превышает 150 МБ.');
 const backup=JSON.parse(text);
 if(backup?.schema!=='concilium-encrypted-backup/v1'||!validMeta(backup.meta)||!Array.isArray(backup.records)||backup.records.length>10000)
  throw Error('Неверный формат резервной копии.');
 const incomingKey=await checkVaultKey(password,backup.meta),values:ClinicalCase[]=[];
 for(const record of backup.records){
  if(typeof record?.id!=='string'||!record.sealed)throw Error('Повреждённая запись.');
  const value=await unseal<ClinicalCase>(incomingKey,record.sealed,'case:'+record.id);
  if(value.id!==record.id||!Array.isArray(value.files)||!Array.isArray(value.events)||!Array.isArray(value.analyses))
   throw Error('Повреждённый случай.');
  values.push(value);
 }
 const incomingDrafts:StoredDraft[]=[];
 if(backup.drafts!==undefined){
  if(!Array.isArray(backup.drafts)||backup.drafts.length>1000)throw Error('Invalid backup drafts');
  const ids=new Set<string>();
  for(const record of backup.drafts){
   if(typeof record?.id!=='string'||!record.id.startsWith('draft:')||!record.sealed||ids.has(record.id))throw Error('Invalid backup draft');
   ids.add(record.id);incomingDrafts.push({id:record.id,revision:record.revision,value:await unseal(incomingKey,record.sealed,record.id)});
  }
 }
 await flushVault();
 const snapshot=await readSnapshot(true);
 const active=snapshot.meta?unlockedKey(snapshot.meta):incomingKey;
 const meta=snapshot.meta??backup.meta;
 const existing=new Set(snapshot.records.map(value=>value.id));
 // Merge without replacing an existing physician case, even if the backup repeats an ID.
 const records=await Promise.all(values.map(value=>{
  const id=existing.has(value.id)?crypto.randomUUID():value.id;
  existing.add(id);
  return encryptCase(active,{...value,id});
 }));
 const preserved=snapshot.meta?[]:await Promise.all(snapshot.records.map(async value=>encryptCase(active,await readCase(value))));
 const existingDrafts=new Set(snapshot.drafts.map(d=>d.id));
 const drafts=await Promise.all([
  ...(snapshot.meta?[]:snapshot.drafts),
  ...incomingDrafts.filter(d=>!existingDrafts.has(d.id)),
 ].map(async d=>({id:d.id,revision:d.revision,sealed:await seal(active,d.value,d.id)})));
 await commit(snapshot,meta,[...preserved,...records],active,drafts);
 session={key:active,check:meta.check.data};
 return records.length;
}

/** Independent local work, without creating a clinical case. Same vault key and write guards. */
export async function readVaultDraft<T>(name:string):Promise<T|undefined>{
 const id='draft:'+name;const db=await vaultDatabase();
 try{
  const tx=db.transaction('settings');const store=tx.objectStore('settings');
  const [meta,record]=await Promise.all([readRequest<VaultMeta|undefined>(store.get('vault')),readRequest<StoredDraft|undefined>(store.get(id))]);
  if(!record)return undefined;
  if(record.sealed){if(!meta)throw Error('Draft encryption metadata missing');return unseal<T>(unlockedKey(meta),record.sealed,id);}
  if(meta)throw Error('Draft is not encrypted');return record.value as T;
 }finally{db.close();}
}
const draftWrites=new Map<string,Promise<void>>();
export function writeVaultDraft(name:string,value:unknown):Promise<void>{
 const snapshot=structuredClone(value);
 const pending=(draftWrites.get(name)??Promise.resolve()).catch(()=>{}).then(()=>storeVaultDraft(name,snapshot));
 draftWrites.set(name,pending);
 void pending.finally(()=>{if(draftWrites.get(name)===pending)draftWrites.delete(name);}).catch(()=>{});
 return pending;
}
async function storeVaultDraft(name:string,value:unknown){
 const id='draft:'+name;const meta=await readMeta();const key=meta?unlockedKey(meta):undefined;
 const revision=crypto.randomUUID();const record:StoredDraft=key?{id,revision,sealed:await seal(key,value,id)}:{id,revision,value};
 await updateStorage((tx,latestMeta)=>{
  if(latestMeta?.check.data!==meta?.check.data||latestMeta&&unlockedKey(latestMeta)!==key)throw Error('Vault changed; draft was not saved');
  tx.objectStore('settings').put(record);
 });
}

/** Optimistic revision guard for independently opened instances of the same instrument. */
export async function readVaultDraftVersioned<T>(name:string):Promise<{value:T|undefined;revision:string|undefined}>{
 const id='draft:'+name,db=await vaultDatabase();try{
  const store=db.transaction('settings').objectStore('settings');const [meta,record]=await Promise.all([readRequest<VaultMeta|undefined>(store.get('vault')),readRequest<StoredDraft|undefined>(store.get(id))]);
  if(!record)return {value:undefined,revision:undefined};
  if(record.sealed){if(!meta)throw Error('Draft encryption metadata missing');return {value:await unseal<T>(unlockedKey(meta),record.sealed,id),revision:record.revision};}
  if(meta)throw Error('Draft is not encrypted');return {value:record.value as T,revision:record.revision};
 }finally{db.close();}
}
export async function writeVaultDraftVersioned(name:string,value:unknown,expected:string|undefined,absentDraft?:string|{name:string;revision:string|undefined}):Promise<string>{
 const id='draft:'+name,revision=crypto.randomUUID(),meta=await readMeta(),key=meta?unlockedKey(meta):undefined;
 const record:StoredDraft=key?{id,revision,sealed:await seal(key,value,id)}:{id,revision,value};let conflict=false,deleted=false;
 await updateStorage((tx,latestMeta)=>{
  if(latestMeta?.check.data!==meta?.check.data||latestMeta&&unlockedKey(latestMeta)!==key)throw Error('Vault changed');
  const store=tx.objectStore('settings'),request=store.get(id) as IDBRequest<StoredDraft|undefined>;
  const guardName=typeof absentDraft==='string'?absentDraft:absentDraft?.name,guardRevision=typeof absentDraft==='string'?undefined:absentDraft?.revision;const guard=guardName?store.get('draft:'+guardName):undefined;let completed=0;const ready=()=>{if(++completed!==(guard?2:1))return;if(guard&&guard.result?.revision!==guardRevision){deleted=true;tx.abort();return;}if(request.result?.revision!==expected){conflict=true;tx.abort();return;}store.put(record);};request.onsuccess=ready;if(guard)guard.onsuccess=ready;
 }).catch(error=>{if(deleted)throw Error('note_deleted');if(conflict)throw Error('draft_changed_in_another_tab');throw error;});
 return revision;
}

/** Atomically change a bounded group of drafts, retaining the vault's encryption and revision guards. */
export async function rewriteVaultDrafts(prefixes:readonly string[],change:(drafts:ReadonlyMap<string,unknown>)=>{put:readonly {name:string;value:unknown}[];remove:readonly string[]}){
 const allowed=(name:string)=>prefixes.some(prefix=>name.startsWith(prefix));
 // Several open editors can commit between snapshot and write; always re-read, never overwrite a newer revision.
 const maxAttempts=8;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  const snapshot=await readSnapshot(true,prefixes),active=snapshot.meta?unlockedKey(snapshot.meta):undefined;
  const records=snapshot.drafts.filter(record=>allowed(record.id.slice(6)));
  const drafts=new Map(await Promise.all(records.map(async record=>[record.id.slice(6),record.sealed?await unseal(active!,record.sealed,record.id):record.value] as const)));
  const plan=change(drafts);if([...plan.remove,...plan.put.map(item=>item.name)].some(name=>!allowed(name)))throw Error('draft_scope');
  const puts=await Promise.all(plan.put.map(async item=>{const id='draft:'+item.name,revision=crypto.randomUUID();return active?{id,revision,sealed:await seal(active,item.value,id)}:{id,revision,value:item.value};}));
  try{await updateStorage((tx,meta,revision)=>{if(revision!==snapshot.revision||meta?.check.data!==snapshot.meta?.check.data)throw Error('draft_batch_conflict');if(meta&&unlockedKey(meta)!==active)throw Error('Vault changed');const settings=tx.objectStore('settings');for(const name of plan.remove)settings.delete('draft:'+name);for(const record of puts)settings.put(record);});return;}
  catch(error){if(!(error instanceof Error)||error.message!=='draft_batch_conflict'||attempt+1===maxAttempts)throw error;}
 }
}
