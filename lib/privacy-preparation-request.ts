import type {ConductInput} from './conductor.ts';
import type {PrivacyPrepared} from './privacy-types.ts';
import {encodeCaseRequest} from './case-material-limits.ts';
export const PRIVACY_PREPARATION_TIMEOUT='Локальная подготовка не завершилась вовремя. Отправка заблокирована; исходные материалы сохранены. Закройте проверку и повторите позже.';
export const PRIVACY_PREPARATION_FAILED='Не удалось подготовить копию. Отправка внешним моделям заблокирована.';
/** Text/CSV normally completes quickly; rendering and OCR retain a longer local deadline. */
export function privacyPreparationDeadline(body:ConductInput){
 const files=[...(body.files??[]),...(body.referenceFiles??[])];
 return files.some(file=>file.image||file.frames?.length||file.binary||/\.(?:pdf|docx|xlsx|zip|dcm|dicom|tiff?)$/i.test(file.name))?120_000:30_000;
}
/** Local service only. A deadline or cancellation never resolves an approved payload. No retry. */
export async function requestPrivacyPreparation(body:ConductInput,options:{finalize?:boolean;allowAudio?:boolean;signal?:AbortSignal;timeoutMs?:number}={},transport:typeof fetch=fetch):Promise<PrivacyPrepared>{
 options.signal?.throwIfAborted();
 const controller=new AbortController();let timeout:ReturnType<typeof setTimeout>|undefined;let stop:()=>void=()=>{};
 const interrupted=new Promise<never>((_resolve,reject)=>{
  stop=()=>{const reason=options.signal?.reason??new DOMException('Cancelled','AbortError');controller.abort(reason);reject(reason);};
  options.signal?.addEventListener('abort',stop,{once:true});
  timeout=setTimeout(()=>{const error=new Error(PRIVACY_PREPARATION_TIMEOUT);controller.abort(error);reject(error);},options.timeoutMs??privacyPreparationDeadline(body));
 });
 try{
  const prepared=(async()=>{
   const response=await transport('/api/privacy/prepare',{method:'POST',headers:{'content-type':'application/json'},body:encodeCaseRequest({body,finalize:options.finalize===true,allowAudio:options.allowAudio===true}),signal:controller.signal});
   if(!response.ok)throw Error(PRIVACY_PREPARATION_FAILED);
   const value=await response.json() as PrivacyPrepared;
   if(!value||!value.body||!Array.isArray(value.warnings)||!Array.isArray(value.excluded))throw Error(PRIVACY_PREPARATION_FAILED);
   return value;
  })();
  return await Promise.race([prepared,interrupted]);
 }finally{if(timeout!==undefined)clearTimeout(timeout);options.signal?.removeEventListener('abort',stop);}
}
