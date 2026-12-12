import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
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
export async function saveNoteDocument(state:ExtensionState,name:string){if(!name.trim()||name.length>160||!state.document.sections.some(section=>section.text.trim()))throw Error('empty_note');for(let n=0;n<3;n++){const stored=await readVaultDraftVersioned<{version:number;items:SavedNote[]}>(key);const rows=collection(stored.value),entry={id:state.document.id,name:name.trim(),updated:new Date().toISOString(),state:structuredClone(state)},items=[entry,...rows.filter(item=>item.id!==entry.id)];if(items.length>200)throw Error('notes_limit');collection({version:1,items});try{await writeVaultDraftVersioned(key,{version:1,items},stored.revision);return items;}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab'||n===2)throw error;}}throw Error('notes_conflict');}
