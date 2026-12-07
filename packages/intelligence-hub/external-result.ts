import type {CaseFile} from '../../lib/conductor.ts';
export interface HubExternalResult {
 version:1;id:string;caseId:string|null;serviceId:string;sourceUrl:string;title:string;text:string;createdAt:string;
 files:CaseFile[];
}
export const HUB_EXTERNAL_LIMIT=8*1024*1024;
export function safeHubSource(value:string):string {
 if(!value)return '';
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.href.length>2000)throw Error('hub_invalid_source');
 // Credentials must not enter clinical notes, exports, queries or the model context.
 if([...url.searchParams.keys()].some(key=>/token|secret|password|api.?key|authorization|signature|session|code/i.test(key))||/hf_[a-z0-9]{12,}|sk-or-v1-/i.test(url.href))throw Error('hub_invalid_source');
 return url.href;
}
export function validateHubExternalResult(value:unknown):HubExternalResult {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('hub_invalid_result');
 const r=value as HubExternalResult;
 if(r.version!==1||typeof r.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)||r.caseId!==null&&(typeof r.caseId!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(r.caseId)))throw Error('hub_invalid_result');
 if(typeof r.serviceId!=='string'||r.serviceId.length>100||typeof r.title!=='string'||!r.title.trim()||r.title.length>200||typeof r.text!=='string'||r.text.length>120000||typeof r.sourceUrl!=='string'||!Array.isArray(r.files)||r.files.length>8||!Number.isFinite(Date.parse(r.createdAt)))throw Error('hub_invalid_result');
 if(!r.text.trim()&&!r.files.length)throw Error('hub_empty_result');
 safeHubSource(r.sourceUrl);
 if(/hf_[a-z0-9]{12,}|sk-or-v1-[a-z0-9]+|\bBearer\s+[a-z0-9_.-]{16,}/i.test(r.title+'\n'+r.text))throw Error('hub_secret');
 let total=0;
 for(const f of r.files){
  if(!f||typeof f!=='object'||typeof f.name!=='string'||f.name.length>240||!/^.+\.(pdf|txt|md|csv|json|xml|dcm|dicom|zip|png|jpe?g|webp)$/i.test(f.name)||/[\u0000-\u001f/\\]/.test(f.name)||typeof f.sha256!=='string'||!/^[a-f0-9]{64}$/.test(f.sha256)||!Number.isSafeInteger(f.bytes)||f.bytes!<=0)throw Error('hub_invalid_result');
  if((f.text!==undefined&&typeof f.text!=='string')||(f.binary!==undefined&&typeof f.binary!=='string')||(f.image!==undefined&&typeof f.image!=='string'))throw Error('hub_invalid_result');
  if(!f.text&&!f.binary&&!f.image)throw Error('hub_invalid_result');
  if(f.image&&(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(f.image)||!f.binary||f.image.split(',')[1]!==f.binary))throw Error('hub_invalid_result');
  total+=f.bytes!;
 }
 if(total>HUB_EXTERNAL_LIMIT||new TextEncoder().encode(JSON.stringify(r)).length>HUB_EXTERNAL_LIMIT*2)throw Error('hub_result_too_large');
 // Pick explicit fields; arbitrary imported properties never become executable app configuration.
 return {version:1,id:r.id,caseId:r.caseId,serviceId:r.serviceId,sourceUrl:safeHubSource(r.sourceUrl),title:r.title.trim(),text:r.text,createdAt:r.createdAt,files:r.files.map(f=>({name:f.name,sha256:f.sha256,bytes:f.bytes,...(f.text===undefined?{}:{text:f.text}),...(f.binary===undefined?{}:{binary:f.binary}),...(f.image===undefined?{}:{image:f.image})}))};
}
export async function verifyHubExternalFiles(result:HubExternalResult):Promise<void>{
 for(const file of result.files){
  let bytes:Uint8Array;
  if(file.binary){
   if(file.binary.length>HUB_EXTERNAL_LIMIT*1.4||!/^[A-Za-z0-9+/]*={0,2}$/.test(file.binary))throw Error('hub_invalid_result');
   const decoded=atob(file.binary);bytes=Uint8Array.from(decoded,c=>c.charCodeAt(0));
  }else if(file.text!==undefined)bytes=new TextEncoder().encode(file.text);
  else throw Error('hub_original_required');
  if(bytes.length!==file.bytes)throw Error('hub_invalid_result');
  if(file.text!==undefined&&(!/\.(txt|md|csv|json|xml)$/i.test(file.name)||new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)!==file.text))throw Error('hub_invalid_result');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==file.sha256)throw Error('hub_invalid_result');
 }
}
export function parseHubTransfer(text:string):HubExternalResult {
 if(new TextEncoder().encode(text).length>HUB_EXTERNAL_LIMIT*2)throw Error('hub_result_too_large');
 return validateHubExternalResult(JSON.parse(text));
}
export function bindHubResult(result:HubExternalResult,caseId:string):HubExternalResult {
 const r=validateHubExternalResult(result);
 if(r.caseId!==null&&r.caseId!==caseId)throw Error('hub_wrong_case');
 return validateHubExternalResult({...r,caseId});
}
