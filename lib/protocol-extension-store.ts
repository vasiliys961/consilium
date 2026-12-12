import {persistExtensionVersions} from './protocol-extension-versions.ts';
import type {ExtensionVersion} from '../packages/protocol-extension/versions.ts';
import {readVaultDraftVersioned,writeVaultDraftVersioned,readVaultCaseById} from './local-vault.ts';
import {newCase,persistStructuredProtocol,persistNewExtendedProtocolCase} from './casebook.ts';
import {extensionCopy} from '../packages/protocol-extension/copy.ts';
import type {ProtocolDocument} from '../packages/protocol/document.ts';
/** Explicit standalone → case transfer is reserved per document; retry cannot create empty duplicate cases. */
export async function saveExtendedProtocol(caseId:string,document:ProtocolDocument,previousVersions:readonly ExtensionVersion[]=[]){
 if(!document.extensionKind)throw Error('extension_required');
 await persistExtensionVersions(document.id,previousVersions);
 if(caseId)return persistStructuredProtocol(caseId,document);
 const key='protocol-extension:case:'+document.id;let reserved=await readVaultDraftVersioned<{caseId:string}>(key);
 if(!reserved.value){const caseId=crypto.randomUUID();try{await writeVaultDraftVersioned(key,{caseId},reserved.revision);reserved={value:{caseId},revision:undefined};}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab')throw error;reserved=await readVaultDraftVersioned<{caseId:string}>(key);}}
 if(!reserved.value)throw Error('case_reservation_failed');const existing=await readVaultCaseById(reserved.value.caseId);
 if(existing){if(!existing.protocols?.some(note=>note.id===document.id))throw Error('case_identity_conflict');return persistStructuredProtocol(existing.id,document);}
 const value=newCase();value.id=reserved.value.caseId;value.title=extensionCopy(document.locale,document.extensionKind);value.context=document.extensionSource?.notes??'';value.protocols=[document];return persistNewExtendedProtocolCase(value);
}
