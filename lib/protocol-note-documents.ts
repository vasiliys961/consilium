import {readVaultDraftVersioned,rewriteVaultDrafts} from './local-vault.ts';
import {extensionKind,extensionDraftKey} from '../packages/protocol-extension/catalog.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
export type SavedNote={id:string;name:string;updated:string;state:ExtensionState};
const key='protocol-notes:documents:v1',trashKey='protocol-notes:trash:v1';
export type TrashedNote=SavedNote&{trashed:string};
function collection(value:unknown):SavedNote[]{
 if(value===undefined)return [];const v=value as {version:number;items:SavedNote[]};
 if(v?.version!==1||!Array.isArray(v.items)||v.items.length>200||v.items.some(item=>{
  const s=item?.state,d=s?.document;
  return typeof item?.id!=='string'||!item.id||typeof item.name!=='string'||!item.name.trim()||item.name.length>160||typeof item.updated!=='string'||!Number.isFinite(Date.parse(item.updated))||s?.version!==1||!extensionKind(s.kind)||!LIVE_LANGS.includes(s.locale as typeof LIVE_LANGS[number])||typeof s.notes!=='string'||typeof s.transcript!=='string'||d?.id!==item.id||d?.locale!==s.locale||!Array.isArray(d?.sections)||!d.sections.length||d.sections.some(section=>typeof section?.id!=='string'||typeof section.title!=='string'||typeof section.text!=='string');
 })||new Set(v.items.map(item=>item.id)).size!==v.items.length)throw Error('notes_version');
 return v.items;
}
export async function readSavedNotes(){return collection((await readVaultDraftVersioned(key)).value);}
/** A content-free marker prevents another tab from re-creating a deleted note. */
export const deletedNoteKey=(id:string)=>'protocol-notes:deleted:v1:'+id;
type NoteMarker={version:1;deleted?:boolean;trashed?:boolean;active?:string};
function assertMarker(marker:unknown,epoch?:string){if(marker&&(!(marker as NoteMarker).active||(marker as NoteMarker).active!==epoch))throw Error('note_deleted');}
export async function assertNoteNotDeleted(id:string,epoch?:string){assertMarker((await readVaultDraftVersioned(deletedNoteKey(id))).value,epoch);}
export async function noteDraftGuard(state:ExtensionState){const name=deletedNoteKey(state.document.id),record=await readVaultDraftVersioned(name);assertMarker(record.value,state.noteEpoch);return {name,revision:record.revision};}
export async function readNoteTrash(){const rows=collection((await readVaultDraftVersioned(trashKey)).value) as TrashedNote[];if(rows.some(item=>!Number.isFinite(Date.parse(item.trashed))))throw Error('notes_version');return rows;}
function notifyRemoval(id:string){if(typeof window!=='undefined'){window.dispatchEvent(new CustomEvent('protocol-note-deleted',{detail:id}));if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('protocol-notes-lifecycle');channel.postMessage({deleted:id});channel.close();}}}
const aliases=(drafts:ReadonlyMap<string,unknown>,id:string)=>[...drafts].filter(([name,value])=>name==='protocol-extension:versions:v1:'+id||name.startsWith('protocol-extension:v1:')&&(value as ExtensionState)?.document?.id===id).map(([name])=>name);
export async function trashNoteDocument(id:string,snapshot?:{state:ExtensionState;name:string}){
 if(!id||snapshot&&snapshot.state.document.id!==id)throw Error('note_id');
 await rewriteVaultDrafts([key,trashKey,deletedNoteKey(id),'protocol-extension:v1:','protocol-extension:versions:v1:'],drafts=>{
  const active=collection(drafts.get(key)),trash=collection(drafts.get(trashKey)),prior=active.find(item=>item.id===id);
  if((drafts.get(deletedNoteKey(id)) as NoteMarker)?.trashed&&trash.some(item=>item.id===id))return {put:[],remove:[]};
  const cached=prior?drafts.get(extensionDraftKey(prior.state.kind,prior.state.locale,'',id)) as ExtensionState|undefined:undefined;const state=structuredClone(snapshot?.state??(cached?.document?.id===id?cached:prior?.state));if(!state)throw Error('note_not_found');assertMarker(drafts.get(deletedNoteKey(id)),state.noteEpoch);
  const shared=(drafts.get('protocol-extension:versions:v1:'+id) as {versions?:ExtensionState['previousVersions']})?.versions??[];
  if(shared.length)state.previousVersions=[...new Map([...(state.previousVersions??[]),...shared].map(value=>[JSON.stringify(value),value])).values()];
  const {previousVersions:_,...head}=state;const headSignature=JSON.stringify(head);for(const [draftKey,value] of drafts){const copy=value as ExtensionState;if(!draftKey.startsWith('protocol-extension:v1:')||copy?.document?.id!==id)continue;const {previousVersions:__,...version}=copy;if(JSON.stringify(version)!==headSignature)state.previousVersions=[...(state.previousVersions??[]),{...structuredClone(version),savedAt:new Date().toISOString()}];}
  const item={id,name:snapshot?.name||prior?.name||'Note',updated:new Date().toISOString(),trashed:new Date().toISOString(),state},items=[item,...trash.filter(row=>row.id!==id)];collection({version:1,items});if(items.length+active.filter(row=>row.id!==id).length>200)throw Error('notes_limit');
  return {put:[{name:key,value:{version:1,items:active.filter(row=>row.id!==id)}},{name:trashKey,value:{version:1,items}},{name:deletedNoteKey(id),value:{version:1,trashed:true}}],remove:aliases(drafts,id)};
 });notifyRemoval(id);
}
export async function restoreNoteDocument(id:string){
 let restored:SavedNote|undefined;
 await rewriteVaultDrafts([key,trashKey,deletedNoteKey(id),'protocol-extension:v1:'],drafts=>{
  const trash=collection(drafts.get(trashKey)),item=trash.find(row=>row.id===id);if(!item||!(drafts.get(deletedNoteKey(id)) as NoteMarker)?.trashed)throw Error('note_not_found');
  const epoch=crypto.randomUUID(),state={...structuredClone(item.state),noteEpoch:epoch};restored={id,name:item.name,updated:new Date().toISOString(),state};const items=[restored,...collection(drafts.get(key)).filter(row=>row.id!==id)];collection({version:1,items});
  return {put:[{name:key,value:{version:1,items}},{name:trashKey,value:{version:1,items:trash.filter(row=>row.id!==id)}},{name:deletedNoteKey(id),value:{version:1,active:epoch}},{name:extensionDraftKey(state.kind,state.locale,'',id),value:state}],remove:[]};
 });return restored!;
}
export async function saveNoteDocument(state:ExtensionState,name:string){
 if(!name.trim()||name.length>160||!state.document.sections.some(section=>section.text.trim()))throw Error('empty_note');let result:SavedNote[]=[];
 await rewriteVaultDrafts([key,trashKey,deletedNoteKey(state.document.id)],drafts=>{
  assertMarker(drafts.get(deletedNoteKey(state.document.id)),state.noteEpoch);
  const rows=collection(drafts.get(key)),entry={id:state.document.id,name:name.trim(),updated:new Date().toISOString(),state:structuredClone(state)};
  result=[entry,...rows.filter(item=>item.id!==entry.id)];if(result.length+collection(drafts.get(trashKey)).length>200)throw Error('notes_limit');collection({version:1,items:result});
  return {put:[{name:key,value:{version:1,items:result}}],remove:[]};
 });return result;
}
/** Remove this standalone note, every cached draft alias and its local version history in one transaction. */
export async function deleteNoteDocument(id:string){
 if(!id)throw Error('note_id');let result:SavedNote[]=[];
 await rewriteVaultDrafts([key,trashKey,deletedNoteKey(id),'protocol-extension:v1:','protocol-extension:versions:v1:'],drafts=>{
  result=collection(drafts.get(key)).filter(item=>item.id!==id);
  const remove=aliases(drafts,id);
  return {put:[{name:key,value:{version:1,items:result}},{name:trashKey,value:{version:1,items:collection(drafts.get(trashKey)).filter(item=>item.id!==id)}},{name:deletedNoteKey(id),value:{version:1,deleted:true}}],remove};
 });
 notifyRemoval(id);
 return result;
}
