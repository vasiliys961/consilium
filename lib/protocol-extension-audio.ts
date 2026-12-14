import {allowedAppOrigin} from './local-ports.ts';
import {signNativePrivacy,nativeAudioGuard,audioDescriptor} from '../integrations/protocol/en/lib/concilium-privacy.ts';
import {transcribeAmbientOpenRouter} from '../integrations/protocol/en/lib/concilium-openrouter-stt.ts';
import {sttModel} from '../integrations/protocol/en/lib/concilium-stt-catalog.ts';
const LIMIT=25*1024*1024;
async function bounded(request:Request){
 if(!allowedAppOrigin(request.headers.get('origin')))throw Error('origin');
 if(Number(request.headers.get('content-length')??0)>LIMIT)throw Error('size');
 const reader=request.body?.getReader();if(!reader)throw Error('input');const chunks:Uint8Array[]=[];let length=0;
 try{while(true){request.signal.throwIfAborted();const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>LIMIT){await reader.cancel();throw Error('size');}chunks.push(part.value);}}finally{reader.releaseLock();}
 const data=new Uint8Array(length);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 const copy=new Request(request.url,{method:'POST',headers:request.headers,body:data,signal:request.signal});const form=await copy.clone().formData(),file=form.get('file');
 if(!(file instanceof File)||!file.size||file.size>24*1024*1024||!/^audio\/(?:wav|x-wav|mpeg|mp3|mp4|x-m4a|m4a|ogg|webm|flac|x-flac|aac|opus)(?:;|$)/i.test(file.type))throw Error('audio');
 sttModel(form.get('model'));return {copy,file,form};
}
/** A local per-file approval never calls a model and cannot authorize different audio bytes. */
export async function approveProtocolAudio(request:Request){try{const {copy,form}=await bounded(request);if(form.get('consent')!=='yes')return Response.json({error:'audio_consent_required'},{status:428});return Response.json({token:signNativePrivacy(await audioDescriptor(copy))},{headers:{'Cache-Control':'no-store'}});}catch(error){return Response.json({error:error instanceof Error?error.message:'audio'},{status:request.signal.aborted?499:error instanceof Error&&error.message==='origin'?403:error instanceof Error&&error.message==='size'?413:400});}}
export async function transcribeProtocolAudio(request:Request,transcribe=transcribeAmbientOpenRouter){try{const {copy,file,form}=await bounded(request);const denied=await nativeAudioGuard(copy);if(denied)return denied;request.signal.throwIfAborted();const locale=String(form.get('language')??'en').split('-')[0];if(!/^[a-z]{2}$/.test(locale))return Response.json({error:'language'},{status:400});const result=await transcribe(await file.arrayBuffer(),file.type,locale,request.signal,sttModel(form.get('model')),{diarize:false});request.signal.throwIfAborted();return Response.json({text:result.text,model:result.model,duration:result.duration,costUsd:result.costUsd??null,...(result.generationId?{generationId:result.generationId}:{}),speakerAssignment:'unverified'},{headers:{'Cache-Control':'no-store'}});}catch(error){return Response.json({error:request.signal.aborted?'cancelled':error instanceof Error&&error.message==='origin'?'origin':'audio_transcription_failed_no_retry'},{status:request.signal.aborted?499:error instanceof Error&&error.message==='origin'?403:502});}}
