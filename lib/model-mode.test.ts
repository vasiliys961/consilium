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
