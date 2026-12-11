import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID, randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { getMigrations } from 'better-auth/db/migration';
import { getBillingAuth } from './auth.ts';
import { billingPool } from './db.ts';
import { BillingStore, customerInvoice } from './store.ts';
import { getBillingState, postInvoice, postVerify } from './http.ts';
import { paymentDestination } from './config.ts';
import { verifyBscEvidence, BSC_RPC } from './bsc.ts';
import { bscEvidenceFixture } from './bsc-fixtures.ts';

const database=process.env.OPUS_BILLING_TEST_DATABASE_URL;
function safeDatabase() {
  if(!database || !/^opus_billing_test_[a-z0-9_]+$/.test(new URL(database).pathname.slice(1)))throw new Error('Isolated test DB required');
  return database;
}
const migration=async(name:string)=>readFile(new URL(`../../migrations/billing/${name}.sql`,import.meta.url),'utf8');

test('BSC PostgreSQL: migration preserves old invoices, $50 fits 18 decimals, parallel quotes and credits are once-only',{skip:!database},async()=>{
  const pool=new Pool({connectionString:safeDatabase(),max:12});
  try {
    await pool.query(await migration('001-ledger'));
    const store=new BillingStore(pool);
    const old=await store.createInvoice({accountId:`old-${randomUUID()}`,requestId:randomUUID(),packageId:'start',network:'tron-mainnet',...paymentDestination('tron-mainnet')});
    await pool.query(await migration('002-bsc'));await pool.query(await migration('002-bsc'));
    assert.deepEqual(await store.invoice(old.accountId,old.id),old);
    const create=(accountId:string)=>store.createInvoice({accountId,requestId:randomUUID(),packageId:'pro',network:'bsc-mainnet',...paymentDestination('bsc-mainnet')});
    const invoices=await Promise.all(Array.from({length:8},()=>create(`bsc-${randomUUID()}`)));
    assert.equal(new Set(invoices.map(i=>i.amountAtomic)).size,8);
    for(const i of invoices) {
      assert.equal(i.baseAmountAtomic,'50000000000000000000');
      assert.equal(BigInt(i.amountAtomic)%1_000_000_000_000n,0n);
      assert.match(customerInvoice(i).paymentAmount,/^50\.\d{6}$/);
    }
    const hash=`0x${randomBytes(32).toString('hex')}`;
    const invoice=invoices[0],proof=verifyBscEvidence(invoice,hash,bscEvidenceFixture(invoice,hash));
    assert.equal(proof.status,'verified');if(proof.status!=='verified')throw new Error('fixture must verify');
    const results=await Promise.all(Array.from({length:8},()=>store.applyTransfer(invoice.accountId,invoice.id,proof.transfer)));
    assert.equal(results.filter(r=>r.applied).length,1);
    assert.equal((await store.snapshot(invoice.accountId)).balanceUnits,'1000.0000');
    assert.equal((await store.snapshot(invoice.accountId)).journal.length,1);
    await assert.rejects(()=>store.applyTransfer(invoices[1].accountId,invoices[1].id,proof.transfer),/transfer_mismatch/);
    const other=verifyBscEvidence(invoices[1],hash,bscEvidenceFixture(invoices[1],hash));
    if(other.status!=='verified')throw new Error('fixture must verify');
    await assert.rejects(()=>store.applyTransfer(invoices[1].accountId,invoices[1].id,other.transfer),/transfer_already_used/);
    assert.equal((await store.snapshot(invoices[1].accountId)).balanceUnits,'0.0000');
    assert.equal((await store.snapshot(old.accountId)).balanceUnits,'0.0000');
  }finally{await pool.end();}
});

test('BSC HTTP/auth/DB: network opt-in, server invoice → trusted finalized RPC → credit → reload; browser proof is ignored',{skip:!database},async()=>{
  const origin='http://127.0.0.1:3238';
  Object.assign(process.env,{NODE_ENV:'test',OPUS_BILLING_ENABLED:'1',OPUS_PAYMENT_WALLETS_CONFIRMED:'1',OPUS_BSC_PAYMENTS_ENABLED:'0',OPUS_BILLING_DATABASE_URL:safeDatabase(),OPUS_BILLING_ORIGIN:origin,OPUS_BILLING_AUTH_SECRET:randomBytes(48).toString('hex')});
  const auth=getBillingAuth(),pool=billingPool(),oldFetch=globalThis.fetch;
  const syntheticIp=`192.0.2.${randomInt(1,255)}`;
  try {
    await(await getMigrations(auth.options)).runMigrations();
    const request=(path:string,body?:unknown,cookie?:string)=>new Request(`${origin}/api/billing${path}`,{method:body?'POST':'GET',headers:{Origin:origin,'X-Forwarded-For':syntheticIp,...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});
    const signup=async()=>{
      const response=await auth.handler(request('/auth/sign-up/email',{email:`bsc-${randomUUID()}@example.test`,password:randomBytes(20).toString('base64url'),name:'Fictional BSC test'}));
      assert.equal(response.status,200);return response.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');
    };
    const cookie=await signup(),other=await signup();
    const body={packageId:'practice',network:'bsc-mainnet',requestId:randomUUID(),recipient:'attacker',tokenContract:'fake',amount:0,units:99999};
    assert.equal((await postInvoice(request('/invoices',body,cookie))).status,503);
    process.env.OPUS_BSC_PAYMENTS_ENABLED='1';
    const created=await postInvoice(request('/invoices',body,cookie));assert.equal(created.status,201);
    const {invoice}=await created.json();assert.equal(invoice.units,'400.0000');assert.equal(invoice.recipient,paymentDestination('bsc-mainnet').recipient);
    assert.match(invoice.paymentRequest,/@56\/transfer/);
    const again=await(await postInvoice(request('/invoices',body,cookie))).json();assert.equal(again.invoice.id,invoice.id);
    const state=await(await getBillingState(request('',undefined,cookie))).json();assert.ok(state.networks.includes('bsc-mainnet'));
    const accountId=(await auth.api.getSession({headers:new Headers({Cookie:cookie})}))!.user.id;
    const original=await new BillingStore(pool).invoice(accountId,invoice.id);
    const evidence=bscEvidenceFixture(original,`0x${randomBytes(32).toString('hex')}`);let missing=true;
    globalThis.fetch=async(input,init)=>{
      assert.equal(String(input),BSC_RPC);const rpc=JSON.parse(String(init?.body));let result:unknown;
      if(rpc.method==='eth_chainId')result=evidence.chainId;
      else if(rpc.method==='eth_getTransactionReceipt')result=missing?null:evidence.receipt;
      else {assert.equal(rpc.method,'eth_getBlockByNumber');result=rpc.params[0]==='finalized'?evidence.finalized:evidence.block;}
      return Response.json({jsonrpc:'2.0',id:1,result});
    };
    const verifyBody={invoiceId:invoice.id,transactionId:evidence.receipt.transactionHash,receipt:evidence.receipt,verification:{status:'verified'}};
    assert.equal((await postVerify(request('/verify',verifyBody,other))).status,404);
    assert.equal((await postVerify(request('/verify',verifyBody,cookie))).status,202);
    assert.equal((await(await getBillingState(request('',undefined,cookie))).json()).balanceUnits,'0.0000');
    missing=false;
    const confirmations=await Promise.all([postVerify(request('/verify',verifyBody,cookie)),postVerify(request('/verify',verifyBody,cookie))]);
    for(const confirmation of confirmations)assert.equal(confirmation.status,200);
    const credited=await(await getBillingState(request('',undefined,cookie))).json();assert.equal(credited.balanceUnits,'400.0000');assert.equal(credited.journal.length,1);assert.equal(credited.invoices[0].status,'paid');
    process.env.OPUS_BSC_PAYMENTS_ENABLED='0';
    assert.equal((await postVerify(request('/verify',verifyBody,cookie))).status,503);
    assert.ok(!(await(await getBillingState(request('',undefined,cookie))).json()).networks.includes('bsc-mainnet'));
    process.env.OPUS_BILLING_ENABLED='0';
  }finally{globalThis.fetch=oldFetch;await pool.end();}
});
