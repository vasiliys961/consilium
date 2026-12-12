import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newCase,persistCase,persistCaseToolNote,persistCaseHubExternalResult,readCases,setCaseTrashed} from './casebook.ts';
import {parseHubAssistantReply,converseWithHub} from './hub-assistant.ts';
import {hubContainsCredential} from './hub-assistant-guard.ts';
import {checkHubHuggingFace} from './hub-huggingface.ts';
import {hubLocalRequest,hubBody} from './hub-server.ts';
import type {HubExternalResult} from '../packages/intelligence-hub/external-result.ts';
test('external result returns to captured case, preserves concurrent work, reloads and deduplicates',async()=>{
 const a=newCase(),b=newCase();await persistCase(a);await persistCase(b);
 const record:HubExternalResult={version:1,id:crypto.randomUUID(),caseId:a.id,serviceId:'openevidence',title:'Synthetic report',text:'Fictional QA only.',sourceUrl:'https://www.openevidence.com/',createdAt:new Date().toISOString(),files:[]};
 await Promise.all([persistCaseToolNote(a.id,'native-note','Keep clinician draft'),persistCaseHubExternalResult(record,'Synthetic imported result'),persistCaseHubExternalResult(record,'Synthetic imported result')]);
 let records=await readCases(true);const mine=records.find(c=>c.id===a.id)!;
 assert.equal(mine.hubExternalResults?.length,1);assert.equal(mine.events.length,2);assert.equal(records.find(c=>c.id===b.id)?.events.length,0);
 await assert.rejects(()=>persistCaseHubExternalResult({...record,text:'different response'},'changed'),/hub_result_conflict/);
 await setCaseTrashed(a.id);await assert.rejects(()=>persistCaseHubExternalResult(record,'retry'),/case_not_active/);
 records=await readCases(true);assert.ok(records.find(c=>c.id===a.id)?.deletedAt);
});
test('Hugging Face credential check uses one fixed identity endpoint, never stores or returns token',async()=>{
 const token='hf_abcdefghijklmnop123456';let calls=0;
 const response=await checkHubHuggingFace(token,async(input,init)=>{calls++;assert.equal(String(input),'https://huggingface.co/api/whoami-v2');assert.equal((init!.headers as Record<string,string>).Authorization,'Bearer '+token);return Response.json({name:'synthetic-user',auth:{accessToken:{role:'read'}}});});
 assert.equal(calls,1);assert.deepEqual(response,{identityVerified:true,inferenceVerified:false,credentialStored:false});assert.doesNotMatch(JSON.stringify(response),/hf_|synthetic-user/);
 await assert.rejects(()=>checkHubHuggingFace('invalid',async()=>{throw Error('must not fetch');}),/invalid_token/);
});
test('assistant output cannot invent services, commands, URLs or receive credentials',async()=>{
 assert.equal(parseHubAssistantReply(JSON.stringify({message:'go https://evil.invalid',services:[],device:false})),null);
 assert.equal(parseHubAssistantReply(JSON.stringify({message:'hello',services:['invented'],device:false})),null);
 assert.ok(hubContainsCredential('token: hf_abcdefghijklmno'));
 let calls=0;const reply=await converseWithHub('Connect AMBOSS','en',{OPENROUTER_API_KEY:'synthetic-test-key'},async(input)=>{calls++;assert.equal(String(input),'https://openrouter.ai/api/v1/chat/completions');return Response.json({choices:[{message:{content:JSON.stringify({message:'Open the official account page.',services:['amboss'],device:false})},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:30,cost:0.00001}});});
 assert.equal(calls,1);assert.equal(reply.usedModel,true);assert.doesNotMatch(JSON.stringify(reply),/billedUsd|actualUsd|synthetic-test-key/);
 await assert.rejects(()=>converseWithHub('hf_abcdefghijklmno','en',{},async()=>{throw Error();}),/hub_invalid_question/);
});
test('local API boundary rejects foreign origins and bounded body reader rejects oversize',async()=>{
 // Next 14 normalizes loopback IPs in NextRequest.url while keeping Host.
 assert.equal(hubLocalRequest(new Request('http://localhost:3248/api/hub/assistant',{headers:{Host:'127.0.0.1:3248',Origin:'http://127.0.0.1:3248'}})),true);
 assert.equal(hubLocalRequest(new Request('http://localhost:3248/api/hub/assistant',{headers:{Host:'127.0.0.1:3207',Origin:'http://127.0.0.1:3207'}})),false);
 assert.equal(hubLocalRequest(new Request('http://localhost:3248/api/hub/assistant',{headers:{Host:'public.invalid:3248',Origin:'http://public.invalid:3248'}})),false);
 assert.equal(hubLocalRequest(new Request('http://127.0.0.1:3248/api/hub/assistant',{headers:{Host:'127.0.0.1:3248',Origin:'http://127.0.0.1:3248'}})),true);
 assert.equal(hubLocalRequest(new Request('http://127.0.0.1:3248/api/hub/assistant',{headers:{Host:'127.0.0.1:3248',Origin:'https://attacker.invalid'}})),false);
 assert.equal(hubLocalRequest(new Request('https://public.invalid/api/hub/assistant',{headers:{Host:'public.invalid',Origin:'https://public.invalid'}})),false);
 await assert.rejects(()=>hubBody(new Request('http://localhost',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'x'.repeat(1000)})}),100),/size/);
});


test('station Copilot opens Hub for device setup and preserves the source case',async()=>{
 const {planPhysicianTask,copilotRequestedOpen,physicianTaskHref}=await import('./physician-task-router.ts');
 assert.deepEqual(planPhysicianTask('Хочу подключить прибор к станции').steps.map(step=>step.tool),['hub']);
 assert.equal(copilotRequestedOpen('Открой Intelligence Hub'),'hub');
 assert.equal(physicianTaskHref('hub','source-case'),'/hub?case=source-case');
});
