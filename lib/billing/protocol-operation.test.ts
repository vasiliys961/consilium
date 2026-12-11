import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID,randomBytes,randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { BillingStore } from './store.ts';
import { BillingOperations } from './operations.ts';
import { runBilledProtocol,withProtocolBilling } from './protocol-operation.ts';
import { TRON_USDT } from './tron.ts';
import type { ProtocolService } from './provider-cost.ts';
import { installProviderMeter } from './provider-meter.ts';
import { getBillingAuth } from './auth.ts';
import { billingPool } from './db.ts';
import { getMigrations } from 'better-auth/db/migration';

const database=process.env.OPUS_BILLING_TEST_DATABASE_URL,origin='http://127.0.0.1:3239';
const enabled={skip:!database};
const request=(id=randomUUID(),body:unknown={text:'PRIVATE_SYNTHETIC_TEXT'},cookie?:string)=>new Request(`${origin}/api/protocol`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','x-opus-operation-id':id,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
async function setup(){
  if(!database || !/^opus_billing_test_[a-z0-9_]+$/.test(new URL(database).pathname.slice(1)))throw Error('Isolated test DB required');
  const pool=new Pool({connectionString:database,max:12});
  for(const name of ['001-ledger','002-bsc','003-protocol-usage'])await pool.query(await readFile(new URL(`../../migrations/billing/${name}.sql`,import.meta.url),'utf8'));
  const store=new BillingStore(pool),operations=new BillingOperations(pool);
  const funded=async()=>{
    const accountId=randomUUID();const invoice=await store.createInvoice({accountId,requestId:randomUUID(),packageId:'start',network:'tron-mainnet',tokenContract:TRON_USDT,recipient:'TMvGdELxrB8vgREjGPcwg8JDStMM7LT9Zs'});
    await store.applyTransfer(accountId,invoice.id,{network:invoice.network,tokenContract:invoice.tokenContract,recipient:invoice.recipient,amountAtomic:invoice.amountAtomic,eventId:randomUUID(),transactionId:randomUUID(),occurredAt:new Date(Date.parse(invoice.createdAt)+1).toISOString()});
    return accountId;
  };
  return {pool,store,operations,funded};
}
// Every provider response in this file is fictional and injected at the trusted server transport.
let dispatch:typeof fetch=async()=>{throw Error('No external network allowed in protocol billing tests');};
const originalFetch=globalThis.fetch;
if(database){globalThis.fetch=(input,init)=>dispatch(input,init);installProviderMeter();}

test('protocol billing: multi-call expense, exact units, replay/concurrency, body tampering and lost settlement recovery',enabled,async()=>{
  const {pool,store,operations,funded}=await setup();
  try{
    const accountId=await funded(),id=randomUUID();let calls=0;
    const ports={operations,account:async()=>accountId,origin,maxUnits:'10'};
    dispatch=async()=>{calls++;return Response.json({id:`gen-${randomUUID()}`,model:'test/model',usage:{cost:calls===1?0.01:0.02},choices:[{message:{content:'PRIVATE_SYNTHETIC_OUTPUT'}}]});};
    const action=async()=>{await(await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'})).json();await(await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'})).json();return Response.json({success:true,protocol:'PRIVATE_SYNTHETIC_OUTPUT',usage:{total_cost:999},costUsd:999});};
    const results=await Promise.allSettled([runBilledProtocol(request(id),'protocol.generate',action,ports),runBilledProtocol(request(id),'protocol.generate',action,ports)]);
    assert.ok(results.some(r=>r.status==='fulfilled'));assert.equal(calls,2);
    const response=await runBilledProtocol(request(id),'protocol.generate',action,ports);const value=await response.json();
    assert.equal(value.protocol,'PRIVATE_SYNTHETIC_OUTPUT');assert.equal(value.billing.debitedUnits,'3.0000');assert.doesNotMatch(JSON.stringify(value),/total_cost|costUsd|gen-/);
    assert.equal((await store.snapshot(accountId)).balanceUnits,'97.0000');assert.equal((await store.snapshot(accountId)).journal.filter(r=>r.kind==='usage').length,1);
    await assert.rejects(()=>runBilledProtocol(request(id,{text:'tampered',accountId:'attacker',actualUsd:'0'}),'protocol.generate',action,ports),/idempotency_conflict/);
    assert.equal(calls,2);
    const untrusted=new Request(`${origin}/api/protocol`,{method:'POST',headers:{Origin:'https://attacker.test','x-opus-operation-id':id}});
    await assert.rejects(()=>runBilledProtocol(untrusted,'protocol.generate',action,ports),/invalid_origin/);
    const poor={...ports,account:async()=>randomUUID()};await assert.rejects(()=>runBilledProtocol(request(),'protocol.generate',action,poor),/insufficient_units/);assert.equal(calls,2);
    // A DB failure during final settlement preserves the clinical result and permits bill recovery only.
    const recoveryId=randomUUID(),finish=operations.finish.bind(operations);let fail=true;
    operations.finish=async(...args)=>{if(fail){fail=false;throw Error('synthetic database outage');}return finish(...args);};
    const oneCall=async()=>{await(await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'})).json();return Response.json({success:true,protocol:'RECOVERED_RESULT'});};
    assert.equal((await(await runBilledProtocol(request(recoveryId),'protocol.draft',oneCall,ports)).json()).protocol,'RECOVERED_RESULT');
    const before=calls;const recovered=await(await runBilledProtocol(request(recoveryId),'protocol.draft',oneCall,ports)).json();assert.equal(recovered.billing.state,'settled');assert.equal(calls,before);
    const metadata=JSON.stringify((await pool.query('SELECT * FROM opus_billing_provider_receipts')).rows);assert.doesNotMatch(metadata,/PRIVATE_SYNTHETIC/);
  }finally{await pool.end();}
});

test('protocol billing: missing/null/estimated cost, timeout, duplicate receipt and over-budget expenses stay for review',enabled,async()=>{
  const {pool,store,operations,funded}=await setup();
  try{
    const cases=[{usage:{cost:null}},{usage:{prompt_tokens:1000,total_cost:0.01}},{duration:60},{usage:{cost:1}}];
    for(const usage of cases){
      const accountId=await funded();const ports={operations,account:async()=>accountId,origin,maxUnits:'10'};
      dispatch=async()=>Response.json({id:`gen-${randomUUID()}`,model:'test/model',...usage});
      const result=await runBilledProtocol(request(),'protocol.transcribe',async()=>{await(await fetch('https://openrouter.ai/api/v1/audio/transcriptions',{method:'POST'})).json();return Response.json({success:true,transcript:'REVIEW_RESULT',cost:999,costKnown:true});},ports);
      const value=await result.json();assert.equal(value.transcript,'REVIEW_RESULT');assert.equal(value.billing.state,'review');assert.equal(value.cost,null);assert.equal(value.costKnown,false);
      const snapshot=await store.snapshot(accountId);assert.equal(snapshot.balanceUnits,'100.0000');assert.equal(snapshot.reservedUnits,'10.0000');
    }
    const accountId=await funded(),ports={operations,account:async()=>accountId,origin,maxUnits:'10'};
    dispatch=async()=>{throw Error('synthetic timeout after sending request');};
    const failed=await runBilledProtocol(request(),'protocol.generate',async()=>{await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'});throw Error('unreachable');},ports);
    assert.equal((await failed.json()).billing.state,'review');
    const validation=await(await runBilledProtocol(request(),'protocol.generate',async()=>Response.json({success:false,error:'Missing template'},{status:400}),ports)).json();assert.equal(validation.billing.state,'released');
    const receiptId=`gen-${randomUUID()}`;dispatch=async()=>Response.json({id:receiptId,usage:{cost:0.01}});
    const action=async()=>{await(await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'})).json();return Response.json({success:true,protocol:'OK'});};
    const a=await funded(),b=await funded();assert.equal((await(await runBilledProtocol(request(),'protocol.generate',action,{...ports,account:async()=>a})).json()).billing.state,'settled');
    assert.equal((await(await runBilledProtocol(request(),'protocol.generate',action,{...ports,account:async()=>b})).json()).billing.state,'review');assert.equal((await store.snapshot(b)).balanceUnits,'100.0000');
  }finally{await pool.end();}
});

test('protocol billing: live SSE text survives, provider costs stay private, settlement follows stream completion',enabled,async()=>{
  const {pool,store,operations,funded}=await setup();
  try{
    const accountId=await funded(),id=randomUUID(),encoder=new TextEncoder();let finish!:()=>void;
    const gate=new Promise<void>(resolve=>{finish=resolve;});const receiptId=`gen-${randomUUID()}`;
    dispatch=async()=>new Response(new ReadableStream({async start(c){c.enqueue(encoder.encode('data: '+JSON.stringify({id:receiptId,choices:[{delta:{content:'STREAM_TEXT'}}]})+'\n\n'));await gate;c.enqueue(encoder.encode('data: '+JSON.stringify({id:receiptId,usage:{cost:0.00000025},choices:[]})+'\n\ndata: [DONE]\n\n'));c.close();}}),{headers:{'Content-Type':'text/event-stream'}});
    const ports={operations,account:async()=>accountId,origin,maxUnits:'10'};
    const result=await runBilledProtocol(request(id),'protocol.generate',()=>fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST'}),ports);
    const reader=result.body!.getReader(),first=await reader.read();assert.match(new TextDecoder().decode(first.value),/STREAM_TEXT/);
    assert.equal((await store.snapshot(accountId)).reservedUnits,'10.0000');
    finish();let rest='';while(true){const part=await reader.read();if(part.done)break;rest+=new TextDecoder().decode(part.value);}
    assert.match(rest,/"type":"billing"/);assert.match(rest,/"debitedUnits":"0.0001"/);assert.doesNotMatch(rest,/"cost"|gen-|"usage"/);
    assert.equal((await store.snapshot(accountId)).balanceUnits,'99.9999');
    const replay=await(await runBilledProtocol(request(id),'protocol.generate',async()=>{throw Error('must not rerun');},ports)).text();assert.match(replay,/STREAM_TEXT/);
  }finally{await pool.end();}
});

test('protocol billing: real server session owns usage; disabled mode preserves the original response',enabled,async()=>{
  const {pool}=await setup();const old={...process.env};
  try{
    process.env.OPUS_PROTOCOL_BILLING_ENABLED='0';const original=Response.json({protocol:'DISABLED',usage:{cost:123}});
    assert.equal(await withProtocolBilling(request(),'protocol.generate',async()=>original),original);
    Object.assign(process.env,{NODE_ENV:'test',OPUS_BILLING_ENABLED:'1',OPUS_PROTOCOL_BILLING_ENABLED:'1',OPUS_PROTOCOL_BILLING_ORIGIN:origin,OPUS_BILLING_ORIGIN:origin,OPUS_BILLING_DATABASE_URL:database!,OPUS_BILLING_AUTH_SECRET:randomBytes(48).toString('hex')});
    const auth=getBillingAuth();await(await getMigrations(auth.options)).runMigrations();
    let called=false;
    const rejected=await withProtocolBilling(request(),'protocol.generate',async()=>{called=true;return Response.json({success:true});});assert.equal(rejected.status,401);assert.equal(called,false);
    const signup=await auth.handler(new Request(`${origin}/api/billing/auth/sign-up/email`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-For':`192.0.2.${randomInt(1,255)}`},body:JSON.stringify({email:`protocol-${randomUUID()}@example.test`,password:randomBytes(20).toString('hex'),name:'Fictional protocol billing'})}));
    assert.equal(signup.status,200);const cookie=signup.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');
    const result=await withProtocolBilling(request(randomUUID(),{accountId:'forged',balance:100000,actualUsd:'0'},cookie),'protocol.generate',async()=>{called=true;return Response.json({success:true});});assert.equal(result.status,402);assert.equal(called,false);
  }finally{try{await billingPool().end();}catch{}for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old);await pool.end();globalThis.fetch=originalFetch;}
});
