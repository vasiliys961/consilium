import {validReference,referenceIdentity,referenceEventId,type Reference} from './reference-types.ts';
import {referenceCaseFile} from './case-reference.ts';
import type {CaseReferenceEntry} from './casebook.ts';
export type ReferenceChoice={reference:Reference;content:'abstract'|'link'};
export function referenceChoices(input:unknown):ReferenceChoice[]{
 if(!Array.isArray(input)||input.length>32)throw Error('reference_selection_invalid');const seen=new Set<string>();
 return input.map(row=>{const reference=validReference(row?.reference);if(!reference||!['link','abstract'].includes(row.content)||row.content==='abstract'&&!reference.abstract?.trim())throw Error('reference_selection_invalid');const key=referenceIdentity(reference);if(seen.has(key))throw Error('reference_selection_duplicate');seen.add(key);return {reference,content:row.content};});
}
/** Keep the physician's exact chosen metadata/text snapshot when search results change. */
export function chooseReference(choices:readonly ReferenceChoice[],reference:Reference,selected:boolean,content?:ReferenceChoice['content']):ReferenceChoice[]{
 const key=referenceIdentity(reference),rest=choices.filter(item=>referenceIdentity(item.reference)!==key);if(!selected)return rest;
 return referenceChoices([...rest,{reference,content:content??(reference.abstract?.trim()?'abstract':'link')}]);
}
export async function referenceBatch(choices:readonly ReferenceChoice[],label:(kind:'abstract'|'link'|'metadata'|'preprint')=>string):Promise<CaseReferenceEntry[]>{
 const selected=referenceChoices(choices);return Promise.all(selected.map(async({reference:ref,content})=>{
  const file=content==='abstract'?await referenceCaseFile(ref):undefined,base=await referenceEventId(ref);
  return {id:base+(file?':'+file.sha256:''),reference:ref,...(file?{file}:{}),text:[label(content)+': '+ref.title,ref.year??'',ref.url,ref.doi?'DOI: '+ref.doi:'',
   label('metadata'),ref.preprint?label('preprint'):''].filter(Boolean).join('\n')};
 }));
}
