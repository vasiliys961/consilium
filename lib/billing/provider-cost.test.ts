import assert from 'node:assert/strict';
import test from 'node:test';
import { providerUsdAtoms, providerMicroUsd, microUsdString } from './provider-cost.ts';
import { providerTarget, readProviderReceipt } from './provider-meter.ts';
import { protocolBillingLanguages,protocolBillingRows } from './protocol-copy.ts';

test('provider cost: exact decimals, explicit zero and aggregate microUSD rounding; unknown is never free',()=>{
  assert.equal(providerUsdAtoms('1.000000000000000001'),1_000_000_000_000_000_001n);
  assert.equal(providerUsdAtoms(1e-7),100_000_000_000n);
  assert.equal(providerUsdAtoms(0),0n);
  for(const value of [null,undefined,false,'',-1,NaN,Infinity,'estimate','0.0000000000000000001'])assert.equal(providerUsdAtoms(value),null);
  assert.equal(providerMicroUsd(providerUsdAtoms('0.0000001')!*10n),1n);
  assert.equal(microUsdString(providerMicroUsd(providerUsdAtoms('0.0123451')!)),'0.012346');
});

test('provider receipt: JSON and split SSE use explicit usage.cost and expose metadata only',async()=>{
  const json=await readProviderReceipt(Response.json({id:'gen-test',model:'test/model',choices:[{message:{content:'PRIVATE_SYNTHETIC_OUTPUT'}}],usage:{cost:0,prompt_tokens:123}}),'openrouter',1);
  assert.equal(json.costAtoms,0n);assert.equal(json.receiptId,'gen-test');assert.doesNotMatch(JSON.stringify({...json,costAtoms:String(json.costAtoms)}),/PRIVATE|prompt_tokens/);
  const encoder=new TextEncoder();const text='data: {"id":"gen-stream","model":"test/model","choices":[{"delta":{"content":"PRIVATE"}}]}\r\n\r\ndata: {"id":"gen-stream","usage":{"cost":0.00123}}\r\n\r\ndata: [DONE]\r\n\r\n';
  const stream=new ReadableStream({start(c){for(let i=0;i<text.length;i+=7)c.enqueue(encoder.encode(text.slice(i,i+7)));c.close();}});
  const receipt=await readProviderReceipt(new Response(stream,{headers:{'Content-Type':'text/event-stream'}}),'openrouter',2);
  assert.equal(receipt.costAtoms,providerUsdAtoms('0.00123'));assert.equal(receipt.receiptId,'gen-stream');
  for(const value of [{usage:{cost:null}},{usage:{total_cost:12}},{cost:12},{usage:{prompt_tokens:1000}}])assert.equal((await readProviderReceipt(Response.json(value),'openrouter',1)).costAtoms,null);
  assert.equal((await readProviderReceipt(Response.json({id:'assembly-job',audio_duration:60,status:'completed',usage:{cost:0.1}}),'assemblyai',1)).costAtoms,null);
});

test('meter routes only exact provider hosts and inference POST endpoints; copy covers all protocol languages',()=>{
  assert.equal(providerTarget('https://openrouter.ai/api/v1/audio/transcriptions',{method:'POST'}),'openrouter');
  assert.equal(providerTarget('https://api.assemblyai.com/v2/transcript',{method:'POST'}),'assemblyai');
  for(const url of ['https://openrouter.ai.evil.test/api/v1/chat/completions','http://openrouter.ai/api/v1/chat/completions','https://openrouter.ai/api/v1/generation'])assert.equal(providerTarget(url,{method:'POST'}),null);
  assert.equal(providerTarget('https://openrouter.ai/api/v1/chat/completions'),null);
  const placeholders=(value:string)=>[...value.matchAll(/\{(\w+)\}/g)].map(v=>v[1]).sort();
  for(const row of Object.values(protocolBillingRows)){assert.equal(row.length,protocolBillingLanguages.length);for(const value of row){assert.ok(value.trim());assert.deepEqual(placeholders(value),placeholders(row[0]));}}
});
