import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { getMigrations } from 'better-auth/db/migration';
import { billingPool } from './db.ts';
import { getBillingAuth } from './auth.ts';
import { getBillingState, postInvoice, postVerify } from './http.ts';
import { tronHex, TRON_USDT } from './tron.ts';

const database=process.env.OPUS_BILLING_TEST_DATABASE_URL;
test('HTTP + real auth + PostgreSQL: invoice → trusted RPC → credit → reload; ownership and origin are enforced',{skip:!database},async()=>{
  if(!database || !/^opus_billing_test_[a-z0-9_]+$/.test(new URL(database).pathname.slice(1)))throw new Error('test DB required');
  const origin='http://127.0.0.1:3237';
  Object.assign(process.env,{NODE_ENV:'test',OPUS_BILLING_ENABLED:'1',OPUS_PAYMENT_WALLETS_CONFIRMED:'1',OPUS_BILLING_DATABASE_URL:database,OPUS_BILLING_ORIGIN:origin,OPUS_BILLING_AUTH_SECRET:randomBytes(48).toString('hex')});
  const auth=getBillingAuth();const pool=billingPool();const oldFetch=globalThis.fetch;
  try {
    await (await getMigrations(auth.options)).runMigrations();
    await pool.query(await readFile(new URL('../../migrations/billing/001-ledger.sql',import.meta.url),'utf8'));
    const request=(path:string,body?:unknown,cookie?:string,requestOrigin=origin)=>new Request(`${origin}/api/billing${path}`,{method:body?'POST':'GET',headers:{Origin:requestOrigin,...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});
    const signup=async()=>{
      const response=await auth.handler(request('/auth/sign-up/email',{email:`billing-${randomUUID()}@example.test`,password:randomBytes(20).toString('base64url'),name:'Synthetic physician'}));
      assert.equal(response.status,200);
      const cookies=response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
      assert.ok(cookies);return cookies;
    };
    const cookie=await signup();const other=await signup();
    assert.equal((await getBillingState(request(''))).status,401);
    const body={packageId:'start',network:'tron-mainnet',requestId:randomUUID(),accountId:'forged',units:999999,amount:0};
    assert.equal((await postInvoice(request('/invoices',body,cookie,'https://attacker.example'))).status,403);
    const created=await postInvoice(request('/invoices',body,cookie));assert.equal(created.status,201);
    const {invoice}=await created.json();assert.equal(invoice.units,'100.0000');assert.notEqual(invoice.paymentAmount,'0');
    const again=await (await postInvoice(request('/invoices',body,cookie))).json();assert.equal(again.invoice.id,invoice.id);
    const hash=randomBytes(32).toString('hex');
    assert.equal((await postVerify(request('/verify',{invoiceId:invoice.id,transactionId:hash},other))).status,404);
    // Fixture is injected into the server transport; there is NO browser/API bypass for verification.
    globalThis.fetch=async(input,init)=>{
      assert.equal(String(input),'https://api.trongrid.io/walletsolidity/gettransactioninfobyid');
      assert.deepEqual(JSON.parse(String(init?.body)),{value:hash});
      const [whole,fraction]=invoice.paymentAmount.split('.');const amount=BigInt(whole)*1_000_000n+BigInt(fraction);
      return Response.json({id:hash,blockNumber:123,blockTimeStamp:Date.parse(invoice.createdAt)+1000,receipt:{result:'SUCCESS'},log:[{address:tronHex(TRON_USDT),topics:['ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef','1'.padStart(64,'0'),tronHex(invoice.recipient).padStart(64,'0')],data:amount.toString(16).padStart(64,'0')}]});
    };
    const verifyBody={invoiceId:invoice.id,transactionId:hash};
    const confirmations=await Promise.all([postVerify(request('/verify',verifyBody,cookie)),postVerify(request('/verify',verifyBody,cookie))]);
    for(const result of confirmations)assert.equal(result.status,200);
    const snapshots=await Promise.all([getBillingState(request('',undefined,cookie)),getBillingState(request('',undefined,other))]);
    const mine=await snapshots[0].json();const theirs=await snapshots[1].json();
    assert.equal(mine.balanceUnits,'100.0000');assert.equal(mine.invoices[0].status,'paid');assert.equal(mine.journal.length,1);
    assert.equal(theirs.balanceUnits,'0.0000');assert.equal(theirs.invoices.length,0);
    assert.doesNotMatch(JSON.stringify(mine),/actualUsd|totalUsd|actual_cost|receipt_id|accountId/);
    process.env.OPUS_BILLING_ENABLED='0';
    assert.equal((await postInvoice(request('/invoices',{...body,requestId:randomUUID()},cookie))).status,503);
    const disabled=await (await getBillingState(request(''))).json();assert.equal(disabled.enabled,false);
  }finally{globalThis.fetch=oldFetch;await pool.end();}
});
