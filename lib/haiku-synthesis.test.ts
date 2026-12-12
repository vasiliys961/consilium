import test from 'node:test';
import assert from 'node:assert/strict';
import {writeLightDraft} from './draft.ts';
import {MODELS} from './cost.ts';
import {analyzeCase} from './analyze-case.ts';
const env={OPENROUTER_API_KEY:'synthetic',CONCILIUM_TRAINING_MODE:'1'};
test('Haiku requests JSON mode directly, keeps local validation, and accepts one complete short summary',async()=>{let calls=0;const result=await writeLightDraft(env,{primaryModel:MODELS.haiku,locale:'en',task:'interpret',note:'SYNTHETIC ONLY',citations:[]},async(_url,init)=>{calls++;const body=JSON.parse(String(init?.body));assert.equal(body.model,MODELS.haiku);assert.equal(body.response_format.type,'json_object');assert.equal(body.reasoning.effort,'low');return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'SYNTHETIC complete summary.',statements:[]})}}]});});assert.equal(calls,1);assert.equal(result?.summary,'SYNTHETIC complete summary.');});
test('truncated or schema-rejected synthesis has one request and never invents a complete summary',async()=>{for(const status of ['length','schema'] as const){let calls=0;const reasons:string[]=[];const result=await writeLightDraft(env,{primaryModel:MODELS.haiku,locale:'en',task:'interpret',note:'SYNTHETIC ONLY',citations:[],onFailure:(_model,reason)=>reasons.push(reason)},async()=>{calls++;return status==='schema'?Response.json({error:{message:'compiled grammar is too large'}},{status:400}):Response.json({choices:[{finish_reason:'length',message:{content:'{"summary":"unfinished'}}]});});assert.equal(result,null);assert.equal(calls,1);assert.deepEqual(reasons,[status==='schema'?'schema_rejected':'truncated']);}});
test('analysis retains a safe synthesis failure category and processing results without retry',async()=>{let calls=0;const result=await analyzeCase({text:'SYNTHETIC ONLY: describe this fictional question.',locale:'en',externalSearch:false,task:'interpret',analysisMode:'training'},{env,fetch:async()=>{calls++;return Response.json({choices:[{finish_reason:'length',message:{content:'{"summary":"partial'}}]});}});assert.equal(calls,1);assert.equal(result.clinicalDraft,'unavailable');assert.deepEqual(result.synthesisFailure,{stage:'synthesis',reason:'truncated'});assert.match(result.draft.summary,/Final answer unavailable/);});

test('clinical Sonnet and Opus management drafts avoid provider grammar compilation without weakening local validation',async()=>{
 for(const model of [MODELS.sonnet,MODELS.opus])for(const valid of [true,false]){
  let calls=0;
  const result=await writeLightDraft({OPENROUTER_API_KEY:'synthetic'},{primaryModel:model,locale:'en',task:'management',note:'SYNTHETIC question only',citations:[]},async(_url,init)=>{
   calls++;const body=JSON.parse(String(init?.body));assert.equal(body.model,model);assert.equal(body.response_format.type,'json_object');
   return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'Synthetic provisional hypothesis; missing information remains unknown.',statements:[],...(valid?{report:{problem:'Synthetic problem'}}:{})})}}]});
  });
  assert.equal(calls,1);assert.equal(Boolean(result),valid);
 }
});
