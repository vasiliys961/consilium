import test from 'node:test';
import assert from 'node:assert/strict';
import {withModelMode,trainingRequest} from './model-mode.ts';
import {complete} from './gateway.ts';
import {MODELS} from './cost.ts';

test('concurrent requests keep training and clinical model policies isolated',async()=>{
 const seen:Record<string,string[]>={training:[],clinical:[]};
 const handler=withModelMode(async request=>{
  const name=trainingRequest()?'training':'clinical';
  await new Promise(resolve=>setImmediate(resolve));
  const result=await complete({OPENROUTER_API_KEY:'mock'},{model:MODELS.opus,fallbackModel:MODELS.sonnet,maxTokens:100,messages:[]},async(_url,init)=>{
   seen[name].push(JSON.parse(String(init?.body)).model);
   return Response.json({choices:[{finish_reason:'stop',message:{content:'Synthetic answer'}}]});
  });
  return Response.json({model:result?.model});
 });
 const [training,clinical]=await Promise.all([handler(new Request('http://localhost',{headers:{cookie:'consilium-training=1'}})),handler(new Request('http://localhost'))]);
 assert.deepEqual(seen,{training:[MODELS.haiku],clinical:[MODELS.opus]});
 assert.equal((await training.json()).model,MODELS.haiku);assert.equal((await clinical.json()).model,MODELS.opus);assert.equal(trainingRequest(),false);
});

test('guideline workflow in training uses Haiku and does not claim a Sonar live search',async()=>{
 const {searchClinicalGuidelines}=await import('./parent-guideline-search.ts');
 const seen:string[]=[];
 const handler=withModelMode(async()=>Response.json(await searchClinicalGuidelines({query:'Synthetic teaching topic',mode:'online',locale:'en'},{OPENROUTER_API_KEY:'mock'},async(_url,init)=>{
  seen.push(JSON.parse(String(init?.body)).model);
  return Response.json({choices:[{finish_reason:'stop',message:{content:'Synthetic teaching answer long enough to satisfy the output contract.'}}]});
 })));
 const response=await handler(new Request('http://localhost',{headers:{cookie:'consilium-training=1'}}));
 const result=await response.json();assert.deepEqual(seen,[MODELS.haiku]);assert.equal(result.model,MODELS.haiku);assert.equal(result.searchMode,'standard');assert.match(result.text,/Учебный режим/);
});

test('training council runs all five perspectives through Haiku only',async()=>{
 const {runConsilium}=await import('./consilium.ts');const seen:string[]=[];
 const handler=withModelMode(async()=>Response.json(await runConsilium({OPENROUTER_API_KEY:'synthetic-mock',CONCILIUM_TRAINING_MODE:'1'}, {note:'SYNTHETIC teaching case',locale:'en',draft:'Unsigned synthetic fixture',citations:[]},async(_url,init)=>{
  seen.push(JSON.parse(String(init?.body)).model);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({text:'Synthetic model perspective; not clinical evidence',source:null})}}],usage:{prompt_tokens:12,completion_tokens:8}});
 })));
 const response=await handler(new Request('http://localhost',{headers:{cookie:'consilium-training=1'}}));const voices=await response.json();assert.equal(voices.length,5);assert.equal(seen.length,5);assert.deepEqual([...new Set(seen)],[MODELS.haiku]);assert.ok(voices.every((voice:{model:string})=>voice.model===MODELS.haiku));
});
