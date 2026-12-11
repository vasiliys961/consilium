import {prepareDiscussionBody} from '@/lib/case-discussion-prepare';
import {CASE_DISCUSSION_PURPOSE,isCaseDiscussionBody} from '@/lib/case-discussion-privacy';
import {terminalEvent,writeTerminalEvent} from '@/lib/telemetry';
import {readCaseRequest} from '@/lib/case-material-limits';
import {validCaseInput} from '@/lib/input-validation';
import {parseLocale} from '@/lib/locale';
import {preparePrivacy} from '@/lib/privacy-prepare';
import {signPrivacy} from '@/lib/privacy-ticket';
import {CHAT_TEXT_PURPOSE,cleanChatText} from '@/lib/privacy-chat';
import {REVIEW_LIMIT} from '@/lib/specialist-options';
export const dynamic='force-dynamic';export const maxDuration=120;
export async function POST(request:Request){
 if(!['127.0.0.1','localhost','[::1]'].includes(new URL(request.url).hostname))return Response.json({error:'local_processor_required'},{status:403});
 const port=new URL(request.url).port,host=request.headers.get('host'),origin=request.headers.get('origin');if(host&&!['127.0.0.1:'+port,'localhost:'+port,'[::1]:'+port].includes(host))return Response.json({error:'local_processor_required'},{status:403});if(origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port,'http://[::1]:'+port].includes(origin))return Response.json({error:'origin'},{status:403});
 const requestId=crypto.randomUUID(),started=performance.now();let files=0,referenceFiles=0;
 writeTerminalEvent(terminalEvent(requestId,'privacy.prepare.started'));
 const reply=(value:unknown,status=200)=>{const durationMs=performance.now()-started;writeTerminalEvent(terminalEvent(requestId,'privacy.prepare.completed',{durationMs,httpStatus:status,files,referenceFiles}));return Response.json(value,{status,headers:{'Cache-Control':'no-store','Server-Timing':`privacy;dur=${durationMs.toFixed(1)}`,'X-Consilium-Preparation':requestId}});};
 try{
  const raw=await readCaseRequest(request);if(raw===null)return reply({error:'size'},413);
  if(request.signal.aborted)return reply({error:'preparation_cancelled'},499);
  const value=JSON.parse(raw);
  if(!validCaseInput(value.body))return reply({error:'input'},400);
  files=value.body.files?.length??0;referenceFiles=value.body.referenceFiles?.length??0;
  if(value.purpose===CASE_DISCUSSION_PURPOSE){
   if(value.consent!==true||!isCaseDiscussionBody(value.body))return reply({error:'discussion_text_only'},400);
   let body;try{body=await prepareDiscussionBody(value.body,value.approvedDelta);}catch{return reply({error:'discussion_delta_review_required'},400);}
   if(!isCaseDiscussionBody(body))return reply({error:'discussion_text_only'},400);
   return reply({body,token:signPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body})});
  }
  if(value.purpose===CHAT_TEXT_PURPOSE){
   const {text,locale,sourceLocale,externalSearch}=value.body;
   if(value.consent!==true||!text?.trim()||text.length>REVIEW_LIMIT)return reply({error:'input'},400);
   const cleaned=cleanChatText(text);
   const body={text:cleaned.text,locale:parseLocale(locale),...(sourceLocale?{sourceLocale}:{}),externalSearch:externalSearch===true,retain:false};
   return reply({body,token:signPrivacy({purpose:CHAT_TEXT_PURPOSE,body})});
  }
  writeTerminalEvent(terminalEvent(requestId,'privacy.prepare.processing',{files,referenceFiles,stage:value.finalize===true?'finalize':'prepare'}));
  const result=await preparePrivacy(value.body,{finalize:value.finalize===true,allowAudio:value.allowAudio===true});
  if(request.signal.aborted)return reply({error:'preparation_cancelled'},499);
  if(value.finalize===true)result.token=signPrivacy(result.body);
  return reply(result);
 }catch{return reply({error:'privacy_preparation_failed'},request.signal.aborted?499:422);}
}
