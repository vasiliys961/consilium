import { createHash } from 'node:crypto';
import { BillingOperations } from './operations.ts';
import { billingPool } from './db.ts';
import { requireBillingAccount, billingOrigin } from './auth.ts';
import { billingEnabled } from './config.ts';
import { BillingError } from './types.ts';
import { withProviderMeter, type ProviderMeterContext } from './provider-meter.ts';
import type { ProtocolService } from './provider-cost.ts';
import { billingText } from './i18n.ts';
import { protocolBillingCopy } from './protocol-copy.ts';
import type { WorkspaceLanguage } from '../workspace-i18n.ts';

type CacheEntry={accountId:string;response:Response;bytes:number;expires:number};
const state=globalThis as typeof globalThis & {__opusProtocolResults?:Map<string,CacheEntry>};
const cache=()=>state.__opusProtocolResults??=new Map<string,CacheEntry>();
const uuid=(value:string)=>/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
const language=(request:Request):WorkspaceLanguage=>{
  const value=request.headers.get('x-opus-ui-language')??request.headers.get('accept-language')?.split(',')[0]?.split('-')[0]??'en';
  return ['ru','en','es','fr','ar','hi','pt-BR','id','tr','zh-CN'].includes(value)?value as WorkspaceLanguage:'en';
};
async function fingerprint(request:Request) {
  const hash=createHash('sha256').update(new URL(request.url).pathname);
  if(Number(request.headers.get('content-length')??0)>25*1024*1024)throw new BillingError('request_too_large',413);
  if(request.headers.get('content-type')?.includes('multipart/form-data')) {
    const form=await request.clone().formData();
    for(const name of [...new Set(form.keys())].sort())for(const item of form.getAll(name)) {
      hash.update(JSON.stringify(name));
      if(typeof item==='string')hash.update(JSON.stringify(item));
      else {if(item.size>24*1024*1024)throw new BillingError('request_too_large',413);hash.update(JSON.stringify([item.type,item.size]));const reader=item.stream().getReader();try{while(true){const part=await reader.read();if(part.done)break;hash.update(part.value);}}finally{reader.releaseLock();}}
    }
  } else {
    const reader=request.clone().body?.getReader();let length=0;
    if(reader)try{while(true){const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>2_000_000)throw new BillingError('request_too_large',413);hash.update(part.value);}}finally{reader.releaseLock();}
  }
  return hash.digest('hex');
}
/** No provider cost, receipt IDs, account IDs or prompts in the customer response. */
export async function customerProtocolResponse(response:Response,billing:unknown,displayLanguage='en') {
  const value=await response.clone().json().catch(()=>({success:false,error:'protocol_response_unavailable'}));
  if(value && typeof value==='object')for(const key of ['usage','cost','costUsd','costKnown','billedUsd','receipt','providerCost','actualUsd','total_cost','cost_details'])delete value[key];
  if(!response.ok) {
    const partial=Object.fromEntries(['protocol','transcript','draft','report','finalNote'].filter(key=>typeof value?.[key]==='string').map(key=>[key,value[key]]));
    return Response.json({success:false,...partial,error:protocolBillingCopy(displayLanguage,'unavailable'),billing},{status:response.status,headers:{'Cache-Control':'no-store','Vary':'Cookie'}});
  }
  if(typeof value?.transcript==='string') {
    const result=billing as {state?:string;debitedUnits?:string}|null;
    value.cost=result?.state==='settled'?Number(result.debitedUnits):null;
    value.costKnown=result?.state==='settled';
  }
  return Response.json({...value,billing},{status:response.status,headers:{'Cache-Control':'no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
}
async function remember(accountId:string,id:string,response:Response) {
  const bytes=(await response.clone().arrayBuffer()).byteLength;
  const entries=cache();for(const [key,value]of entries)if(value.expires<Date.now())entries.delete(key);
  if(bytes>1_000_000)return;
  while(entries.size>=8 || [...entries.values()].reduce((sum,value)=>sum+value.bytes,0)+bytes>4_000_000)entries.delete(entries.keys().next().value!);
  entries.set(id,{accountId,response:response.clone(),bytes,expires:Date.now()+5*60_000});
}
export interface ProtocolBillingPorts { operations:BillingOperations; account(request:Request):Promise<string>;origin:string;maxUnits:string }
function safeSseFrame(frame:string,displayLanguage='en') {
  if(!frame.trim() || frame.startsWith(':'))return frame;
  const data=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
  if(data==='[DONE]')return null;
  try {
    const value=JSON.parse(data);
    for(const key of ['usage','cost','costUsd','billedUsd','receipt','providerCost','actualUsd','total_cost','cost_details'])delete value[key];
    if(value.error)value.error=protocolBillingCopy(displayLanguage,'unavailable');
    // Drop provider generation identifiers; retain all clinical text deltas.
    delete value.id;
    return `data: ${JSON.stringify(value)}`;
  }catch{return '';}
}
function billedProtocolStream(response:Response,context:ProviderMeterContext,accountId:string,id:string,service:ProtocolService,operations:BillingOperations,displayLanguage:string) {
  const reader=response.body!.getReader(),decoder=new TextDecoder(),encoder=new TextEncoder();
  let cancelled=false;
  const stream=new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer='',saved='',complete=false,overflow=false;
      const send=(text:string)=>{if(!cancelled)controller.enqueue(encoder.encode(text));if(saved.length+text.length<=1_000_000)saved+=text;else overflow=true;};
      try {
        while(true) {
          const part=await reader.read();if(part.done){complete=true;break;}
          buffer+=decoder.decode(part.value,{stream:true});buffer=buffer.replace(/\r\n/g,'\n');
          if(buffer.length>2_000_000)throw Error('oversized_sse_frame');
          let at:number;while((at=buffer.indexOf('\n\n'))>=0) {
            const frame=safeSseFrame(buffer.slice(0,at),displayLanguage);buffer=buffer.slice(at+2);if(frame)send(`${frame}\n\n`);
          }
        }
        buffer+=decoder.decode();if(buffer.trim()){const frame=safeSseFrame(buffer,displayLanguage);if(frame)send(`${frame}\n\n`);}
      }catch{context.persistenceFailed=true;send(`data: ${JSON.stringify({error:'Protocol response interrupted; review the partial draft before use.'})}\n\n`);}
      finally{reader.releaseLock();}
      await Promise.all(context.tasks);
      let billing:unknown;
      try{billing=await operations.finish(accountId,id,complete?response.status:502,context.persistenceFailed);}
      catch{billing={operationId:id,service,state:'review',debitedUnits:'0.0000'};}
      send(`data: ${JSON.stringify({type:'billing',billing})}\n\n`);
      send('data: [DONE]\n\n');
      if(complete && !cancelled && !overflow)await remember(accountId,id,new Response(saved,{headers:{'Content-Type':'text/event-stream'}}));
      if(!cancelled)controller.close();
    },
    async cancel(){cancelled=true;try{await reader.cancel();}catch{}},
  });
  return new Response(stream,{status:response.status,headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','Vary':'Cookie','X-Opus-Billing':'1',...(response.headers.get('x-resolved-model')?{'x-resolved-model':response.headers.get('x-resolved-model')!}:{})}});
}
/** Testable server boundary. Authorization and amounts are NEVER supplied in the browser payload. */
export async function runBilledProtocol(request:Request,service:ProtocolService,action:()=>Promise<Response>,ports:ProtocolBillingPorts) {
  if(request.headers.get('origin')!==ports.origin || new URL(request.url).origin!==ports.origin || request.headers.get('sec-fetch-site')==='cross-site')throw new BillingError('invalid_origin',403);
  const requestId=request.headers.get('x-opus-operation-id')??'';
  if(!uuid(requestId))throw new BillingError('invalid_request_id');
  const accountId=await ports.account(request);
  const op=await ports.operations.begin({accountId,requestId,service,maxUnits:ports.maxUnits,fingerprint:await fingerprint(request)});
  if(!op.owner) {
    const saved=cache().get(op.id);
    const billing=saved&&saved.accountId===accountId&&saved.expires>Date.now()&&op.state==='running'
      ?await ports.operations.finish(accountId,op.id,saved.response.status)
      :await ports.operations.resume(accountId,op.id);
    if(saved && saved.accountId===accountId && saved.expires>Date.now()) {
      if(saved.response.headers.get('content-type')?.includes('text/event-stream')) {
        const text=await saved.response.clone().text();
        const frames=text.split('\n\n').filter(frame=>{
          const data=frame.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
          if(!data || data==='[DONE]')return false;
          try{return JSON.parse(data).type!=='billing';}catch{return true;}
        });
        return new Response(frames.join('\n\n')+`\n\ndata: ${JSON.stringify({type:'billing',billing})}\n\ndata: [DONE]\n\n`,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','Vary':'Cookie','X-Opus-Billing':'1'}});
      }
      return customerProtocolResponse(saved.response.clone(),billing,request.headers.get('x-opus-ui-language')??language(request));
    }
    throw new BillingError(op.state==='running'?'operation_running':'operation_completed',409);
  }
  const context:ProviderMeterContext={started:()=>ports.operations.started(op.id),receipt:value=>ports.operations.receipt(op.id,value),tasks:[],persistenceFailed:false};
  let response:Response;
  try {response=await withProviderMeter(context,action);} catch {response=Response.json({success:false,error:billingText(language(request),'errGeneric')},{status:502});}
  if(response.headers.get('content-type')?.includes('text/event-stream') && response.body)return billedProtocolStream(response,context,accountId,op.id,service,ports.operations,request.headers.get('x-opus-ui-language')??language(request));
  await Promise.all(context.tasks);
  // Keep the result in bounded process memory BEFORE final settlement, without persisting PHI in Billing.
  const clean=await customerProtocolResponse(response,null,request.headers.get('x-opus-ui-language')??language(request));await remember(accountId,op.id,clean);
  let billing:unknown;
  try{billing=await ports.operations.finish(accountId,op.id,response.status,context.persistenceFailed);}
  catch {billing={operationId:op.id,service,state:'review',debitedUnits:'0.0000'};}
  return customerProtocolResponse(response,billing,request.headers.get('x-opus-ui-language')??language(request));
}

export async function protocolBillingState(request:Request) {
  const headers={'Cache-Control':'no-store','Vary':'Cookie'};
  if(process.env.OPUS_PROTOCOL_BILLING_ENABLED!=='1')return Response.json({enabled:false},{headers});
  try {
    if(!billingEnabled())throw new BillingError('billing_disabled',503);
    const accountId=await requireBillingAccount(request);
    const {BillingStore}=await import('./store.ts');
    const snapshot=await new BillingStore(billingPool()).snapshot(accountId);
    return Response.json({enabled:true,availableUnits:snapshot.availableUnits,audioMaxUnits:process.env.OPUS_PROTOCOL_AUDIO_MAX_UNITS??'20',textMaxUnits:process.env.OPUS_PROTOCOL_TEXT_MAX_UNITS??'50',accountUrl:`${billingOrigin()}/billing`},{headers});
  }catch(error){
    const signInRequired=error instanceof BillingError&&error.code==='sign_in_required';let accountUrl:string|undefined;try{accountUrl=`${billingOrigin()}/billing`;}catch{}
    return Response.json({enabled:true,signInRequired,unavailable:!signInRequired,accountUrl},{status:signInRequired?401:503,headers});
  }
}
export async function withProtocolBilling(request:Request,service:ProtocolService,action:()=>Promise<Response>) {
  if(process.env.OPUS_PROTOCOL_BILLING_ENABLED!=='1')return action();
  try {
    if(!billingEnabled())throw new BillingError('billing_disabled',503);
    const origin=process.env.OPUS_PROTOCOL_BILLING_ORIGIN;
    if(!origin || !['http:','https:'].includes(new URL(origin).protocol))throw new BillingError('billing_not_configured',503);
    // Validate the configured parent identity origin before accepting its session cookies.
    billingOrigin();
    const maxUnits=service==='protocol.transcribe'?(process.env.OPUS_PROTOCOL_AUDIO_MAX_UNITS??'20'):(process.env.OPUS_PROTOCOL_TEXT_MAX_UNITS??'50');
    return await runBilledProtocol(request,service,action,{operations:new BillingOperations(billingPool()),account:requireBillingAccount,origin,maxUnits});
  }catch(error) {
    const code=error instanceof BillingError?error.code:'billing_unavailable';
    return Response.json({success:false,error:protocolBillingCopy(request.headers.get('x-opus-ui-language')??language(request),code==='insufficient_units'?'insufficient':code==='operation_running'?'running':code==='operation_completed'?'completed':code==='sign_in_required'?'signIn':'unavailable'),code},{status:error instanceof BillingError?error.status:503,headers:{'Cache-Control':'no-store','Vary':'Cookie'}});
  }
}
