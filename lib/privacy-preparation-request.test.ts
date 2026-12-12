import test from 'node:test';
import assert from 'node:assert/strict';
import {requestPrivacyPreparation,privacyPreparationDeadline,PRIVACY_PREPARATION_TIMEOUT} from './privacy-preparation-request.ts';
const body={text:'SYNTHETIC only',files:[{name:'synthetic.csv',text:'I,II\n0,1'}]};
const prepared={body,removed:0,warnings:[],excluded:[],audioAvailable:false,manualImages:[]};
test('local preparation sends one exact copy, has bounded deadlines and returns no automatic approval',async()=>{
 let calls=0;const result=await requestPrivacyPreparation(body,{},async(url,init)=>{calls++;assert.equal(url,'/api/privacy/prepare');const sent=JSON.parse(String(init?.body));assert.deepEqual(sent,{body,finalize:false,allowAudio:false});return Response.json(prepared);});assert.equal(calls,1);assert.equal(result.token,undefined);assert.deepEqual(result,prepared);
 assert.equal(privacyPreparationDeadline(body),30_000);assert.equal(privacyPreparationDeadline({files:[{name:'scan.pdf',binary:'SYNTHETIC'}]}),120_000);
});
test('a preparation transport that never responds times out, aborts once and does not retry or approve',async()=>{
 let calls=0,aborts=0,approved=0;const transport:typeof fetch=async(_url,init)=>{calls++;init?.signal?.addEventListener('abort',()=>aborts++);return new Promise<Response>(()=>{});};
 await assert.rejects(requestPrivacyPreparation(body,{timeoutMs:10},transport).then(value=>{approved++;return value;}),error=>error instanceof Error&&error.message===PRIVACY_PREPARATION_TIMEOUT);assert.equal(calls,1);assert.equal(aborts,1);assert.equal(approved,0);
});
test('deadline also covers a response body that never finishes',async()=>{
 let signal:AbortSignal|undefined;const transport:typeof fetch=async(_url,init)=>{signal=init?.signal??undefined;return {ok:true,json:()=>new Promise(()=>{})} as unknown as Response;};
 await assert.rejects(requestPrivacyPreparation(body,{timeoutMs:10},transport),new RegExp(PRIVACY_PREPARATION_TIMEOUT));assert.equal(signal?.aborted,true);
});
test('cancel interrupts a pending request even when transport ignores abort and its later response never approves',async()=>{
 const controller=new AbortController();let complete!:(value:Response)=>void,signal:AbortSignal|undefined,approvals=0;
 const pending=requestPrivacyPreparation(body,{signal:controller.signal},async(_url,init)=>{signal=init?.signal??undefined;return new Promise<Response>(resolve=>complete=resolve);}).then(value=>{approvals++;return value;});
 controller.abort();await assert.rejects(pending,{name:'AbortError'});assert.equal(signal?.aborted,true);complete(Response.json({...prepared,token:'late synthetic token'}));await new Promise(resolve=>setImmediate(resolve));assert.equal(approvals,0);
});
test('already cancelled or invalid local responses never produce a reviewed payload',async()=>{
 const controller=new AbortController();controller.abort();let calls=0;await assert.rejects(requestPrivacyPreparation(body,{signal:controller.signal},async()=>{calls++;return Response.json(prepared);}),{name:'AbortError'});assert.equal(calls,0);
 await assert.rejects(requestPrivacyPreparation(body,{},async()=>Response.json({body})),/заблокирована/);
});
