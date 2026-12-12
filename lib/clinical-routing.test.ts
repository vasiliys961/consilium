import test from 'node:test';
import assert from 'node:assert/strict';
import {clinicalRoute} from './clinical-routing.ts';
import {MODELS} from './cost.ts';
import {analyzeCase} from './analyze-case.ts';
import {preparePrivacy} from './privacy-prepare.ts';
import {validCaseInput} from './input-validation.ts';

const env = {OPENROUTER_API_KEY:'offline-test', POLZA_API_KEY:undefined};
const reply = () => Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'Synthetic unsigned draft',statements:[],report:{problem:'Synthetic'}})}}],usage:{prompt_tokens:10,completion_tokens:20}});

test('standard, manual advanced and short high-risk contexts select the requested route',()=>{
 assert.equal(clinicalRoute('Routine case review').model,MODELS.sonnet);
 assert.equal(clinicalRoute('Routine case review','opus').model,MODELS.opus);
 for(const text of ['K 6.8 mmol/L','Калий 6,8 ммоль/л','QTc 610 ms','АД 78/50','Conflicting data','Complex case'])assert.equal(clinicalRoute(text).model,MODELS.opus,text);
 assert.equal(clinicalRoute('K 4.2 mmol/L; QTc 410 ms').model,MODELS.sonnet);
 assert.equal(clinicalRoute('K 6.8 mmol/L','opus',true).model,MODELS.haiku);
});

test('privacy review preserves mode and manual model preference; API rejects unknown values',async()=>{
 const prepared=await preparePrivacy({text:'Synthetic case',analysisMode:'training',clinicalModel:'opus'},{finalize:true});
 assert.equal(prepared.body.analysisMode,'training');assert.equal(prepared.body.clinicalModel,'opus');
 assert.equal(validCaseInput({analysisMode:'untrusted'}),false);
 assert.equal(validCaseInput({clinicalModel:'untrusted'}),false);
});

for(const [text,choice,model] of [['Routine case review','auto',MODELS.sonnet],['K 6.8 mmol/L','auto',MODELS.opus],['Routine case review','opus',MODELS.opus]] as const){
 test(`analyzeCase routes ${text} / ${choice} without a council`,async()=>{
  const calls:string[]=[];
  const result=await analyzeCase({text,clinicalModel:choice,externalSearch:false},{env,fetch:async(url,init)=>{
   assert.match(String(url),/^https:\/\/openrouter.ai\//);calls.push(JSON.parse(String(init?.body)).model);return reply();
  }});
  assert.deepEqual(calls,[model]);assert.equal(result.clinicalDraft,'generated');assert.equal(result.voices.length,0);assert.equal(result.clinicalRoute?.model,model);
 });
}

test('mentioning a council in patient notes never authorizes one',async()=>{
 const calls:string[]=[];
 const result=await analyzeCase({text:'Ранее консилиум обсуждал этот случай. Не запускать second opinions.',externalSearch:false},{env,fetch:async(_url,init)=>{calls.push(JSON.parse(String(init?.body)).model);return reply();}});
 assert.deepEqual(calls,[MODELS.sonnet]);assert.deepEqual(result.voices,[]);
});

test('training preserves file and council workflows with Haiku as the sole model',async()=>{
 const calls:string[]=[];
 const result=await analyzeCase({text:'Synthetic case',files:[{name:'note.txt',text:'Synthetic findings'}],analysisMode:'training',clinicalModel:'opus',consilium:true,externalSearch:false},{env,fetch:async(url,init)=>{
  assert.match(String(url),/^https:\/\/openrouter.ai\//);calls.push(JSON.parse(String(init?.body)).model);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'Synthetic unsigned draft',statements:[],report:{problem:'Synthetic'},text:'Synthetic perspective',source:null})}}],usage:{prompt_tokens:10,completion_tokens:20}});
 }});
 assert.ok(calls.length>=6);assert.ok(calls.every(model=>model===MODELS.haiku));assert.equal(result.voices.length,5);assert.ok(result.voices.every(voice=>voice.model===MODELS.haiku));assert.match(result.draft.summary,/Учебный режим|Training mode/);assert.equal(result.clinicalRoute?.mode,'training');
});

for(const analysisMode of ['training','clinical'] as const){
 test(`${analysisMode} does not fall back to an unrequested model on failure`,async()=>{
  const calls:string[]=[];
  const result=await analyzeCase({text:'Synthetic',analysisMode,clinicalModel:'opus',externalSearch:false},{env,fetch:async(_url,init)=>{calls.push(JSON.parse(String(init?.body)).model);return Response.json({error:{message:'offline failure'}},{status:503});}});
  assert.ok(calls.length>0);assert.ok(calls.every(model=>model===(analysisMode==='training'?MODELS.haiku:MODELS.opus)));assert.equal(result.clinicalDraft,'unavailable');
 });
}

for (const text of ['Ранее консилиум обсуждал этот случай.', 'Several opinions are recorded in the referral.', 'Прошу консилиум', 'Please run a consilium']) {
 test(`case text cannot override an explicit disabled council: ${text}`,async()=>{
  const calls:string[]=[];
  const result=await analyzeCase({text,consilium:false,externalSearch:false},{env,fetch:async(_url,init)=>{calls.push(JSON.parse(String(init?.body)).model);return reply();}});
  assert.deepEqual(calls,[MODELS.sonnet]);assert.deepEqual(result.voices,[]);
 });
}

test('an explicitly enabled clinical council produces its five perspectives',async()=>{
 const calls:string[]=[];
 const result=await analyzeCase({text:'Routine synthetic case review',consilium:true,externalSearch:false},{env,fetch:async(_url,init)=>{
  calls.push(JSON.parse(String(init?.body)).model);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'Synthetic unsigned draft',statements:[],report:{problem:'Synthetic'},text:'Synthetic perspective',source:null})}}],usage:{prompt_tokens:10,completion_tokens:20}});
 }});
 assert.equal(calls[0],MODELS.sonnet);assert.ok(calls.length>=6);assert.equal(result.voices.length,5);assert.ok(calls.some(model=>model!==MODELS.sonnet));
});

test('failed clinical council keeps the draft but never fabricates successful opinions or uses Polza',async()=>{
 const urls:string[]=[];
 const result=await analyzeCase({text:'Routine synthetic case review',consilium:true,externalSearch:false},{env:{...env,POLZA_API_KEY:'unused-offline-sentinel'},fetch:async(url,init)=>{
  urls.push(String(url));assert.match(String(url),/^https:\/\/openrouter.ai\//);
  const body=JSON.parse(String(init?.body));
  const isDraft=body.model===MODELS.sonnet&&urls.length===1;
  return isDraft?reply():Response.json({error:{message:'Synthetic provider outage'}},{status:503});
 }});
 assert.equal(result.clinicalDraft,'generated');
 assert.equal(result.voices.length,5);
 assert.ok(result.voices.every(voice=>voice.status==='not_assessed'));
 // Four failed opinions must not trigger a fifth paid synthesis of absent votes.
 assert.equal(urls.length,5); // one clinical draft plus four council attempts
 assert.ok(result.voices.every(voice=>voice.text===''&&voice.model===null));
 assert.equal(JSON.stringify(result).includes('unused-offline-sentinel'),false);
});
