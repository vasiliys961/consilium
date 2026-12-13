import {readVaultDraftVersioned,rewriteVaultDrafts} from './local-vault.ts';
import {extensionKind} from '../packages/protocol-extension/catalog.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
export type SavedNote={id:string;name:string;updated:string;state:ExtensionState};
const key='protocol-notes:documents:v1';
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
export async function assertNoteNotDeleted(id:string){if((await readVaultDraftVersioned(deletedNoteKey(id))).value)throw Error('note_deleted');}
export async function saveNoteDocument(state:ExtensionState,name:string){
 if(!name.trim()||name.length>160||!state.document.sections.some(section=>section.text.trim()))throw Error('empty_note');let result:SavedNote[]=[];
 await rewriteVaultDrafts([key,deletedNoteKey(state.document.id)],drafts=>{
  if(drafts.has(deletedNoteKey(state.document.id)))throw Error('note_deleted');
  const rows=collection(drafts.get(key)),entry={id:state.document.id,name:name.trim(),updated:new Date().toISOString(),state:structuredClone(state)};
  result=[entry,...rows.filter(item=>item.id!==entry.id)];if(result.length>200)throw Error('notes_limit');collection({version:1,items:result});
  return {put:[{name:key,value:{version:1,items:result}}],remove:[]};
 });return result;
}
/** Remove this standalone note, every cached draft alias and its local version history in one transaction. */
export async function deleteNoteDocument(id:string){
 if(!id)throw Error('note_id');let result:SavedNote[]=[];
 await rewriteVaultDrafts([key,deletedNoteKey(id),'protocol-extension:v1:','protocol-extension:versions:v1:'],drafts=>{
  result=collection(drafts.get(key)).filter(item=>item.id!==id);
  const remove=[...drafts].filter(([name,value])=>name==='protocol-extension:versions:v1:'+id||name.startsWith('protocol-extension:v1:')&&(value as ExtensionState)?.document?.id===id).map(([name])=>name);
  return {put:[{name:key,value:{version:1,items:result}},{name:deletedNoteKey(id),value:{version:1,deleted:true}}],remove};
 });
 if(typeof window!=='undefined'){window.dispatchEvent(new CustomEvent('protocol-note-deleted',{detail:id}));if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel('protocol-notes-lifecycle');channel.postMessage({deleted:id});channel.close();}}
 return result;
}
