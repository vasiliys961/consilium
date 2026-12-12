import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
import {readProtocolLayout,type PersonalProtocolLayout} from '../packages/protocol-extension/layout.ts';
import type {ExtensionKind} from '../packages/protocol-extension/catalog.ts';
const key=(kind:ExtensionKind,locale:string)=>'protocol-personal-layouts:v1:'+JSON.stringify([kind,locale]);
function collection(input:unknown,kind:ExtensionKind,locale:string){
 if(input===undefined)return [];
 const value=input as {version?:unknown;items?:unknown};if(!value||value.version!==1||!Array.isArray(value.items)||value.items.length>16)throw Error('invalid_protocol_layout_collection');
 const items=value.items.map(readProtocolLayout);if(items.some(item=>!item||item.kind!==kind||item.locale!==locale))throw Error('invalid_protocol_layout_collection');return items as PersonalProtocolLayout[];
}
export async function readPersonalProtocolLayouts(kind:ExtensionKind,locale:string){return collection((await readVaultDraftVersioned(key(kind,locale))).value,kind,locale);}
/** Existing vault encryption and compare-and-swap; concurrent saves never overwrite another tab's layouts. */
export async function savePersonalProtocolLayout(input:PersonalProtocolLayout){
 const layout=readProtocolLayout(input);if(!layout)throw Error('invalid_protocol_layout');
 for(let attempt=0;attempt<3;attempt++){
  const stored=await readVaultDraftVersioned(key(layout.kind,layout.locale)),items=collection(stored.value,layout.kind,layout.locale),same=(name:string)=>name.normalize('NFKC').toLowerCase()===layout.name.normalize('NFKC').toLowerCase();
  const next=[layout,...items.filter(item=>!same(item.name))];if(next.length>16)throw Error('protocol_layout_limit');
  try{await writeVaultDraftVersioned(key(layout.kind,layout.locale),{version:1,items:next},stored.revision);return next;}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab'||attempt===2)throw error;}
 }
 throw Error('protocol_layout_conflict');
}
