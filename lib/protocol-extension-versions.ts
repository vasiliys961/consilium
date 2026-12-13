import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
import {deletedNoteKey} from './protocol-note-documents.ts';
import type {ExtensionVersion} from '../packages/protocol-extension/versions.ts';
const key=(id:string)=>'protocol-extension:versions:v1:'+id;
export function mergeExtensionVersions(id:string,...groups:readonly (readonly ExtensionVersion[])[]){
 const seen=new Set<string>(),merged:ExtensionVersion[]=[];
 for(const version of groups.flat()){if(version.document.id!==id)throw Error('version_document_mismatch');const signature=JSON.stringify(version);if(!seen.has(signature)){seen.add(signature);merged.push(version);}}
 return merged;
}
export async function readExtensionVersions(id:string){const saved=await readVaultDraftVersioned<{version:1;versions:ExtensionVersion[]}>(key(id));return saved.value?.version===1?mergeExtensionVersions(id,saved.value.versions):[];}
/** History follows document identity when a standalone draft is saved into a case. */
export async function persistExtensionVersions(id:string,versions:readonly ExtensionVersion[]){
 if(!versions.length)return;
 for(let attempt=0;attempt<3;attempt++){
  const saved=await readVaultDraftVersioned<{version:1;versions:ExtensionVersion[]}>(key(id));
  const merged=mergeExtensionVersions(id,saved.value?.versions??[],versions);
  try{await writeVaultDraftVersioned(key(id),{version:1,versions:merged},saved.revision,deletedNoteKey(id));return;}
  catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab')throw error;}
 }
 throw Error('draft_changed_in_another_tab');
}
