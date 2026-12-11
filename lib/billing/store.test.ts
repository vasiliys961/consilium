import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { BillingStore, customerInvoice } from './store.ts';
import { TRON_USDT } from './tron.ts';
import type { Invoice, VerifiedTransfer } from './types.ts';

const database=process.env.OPUS_BILLING_TEST_DATABASE_URL;
const options={skip:!database};
function testPool() {
  if(!database || !/^opus_billing_test_[a-z0-9_]+$/.test(new URL(database).pathname.slice(1)))throw new Error('Isolated test database name required');
  return new Pool({connectionString:database,max:12});
}
const recipient='TMvGdELxrB8vgREjGPcwg8JDStMM7LT9Zs';
function transfer(i:Invoice,eventId=randomUUID()):VerifiedTransfer {return {network:i.network,eventId,transactionId:eventId,recipient:i.recipient,tokenContract:i.tokenContract,amountAtomic:i.amountAtomic,occurredAt:new Date(Date.parse(i.createdAt)+1000).toISOString()};}
const create=(s:BillingStore,accountId:string)=>s.createInvoice({accountId,requestId:randomUUID(),packageId:'start',network:'tron-mainnet',recipient,tokenContract:TRON_USDT});

test('PostgreSQL: payment application survives retries, concurrency and another-account hash reuse',options,async()=>{
  const pool=testPool();
  try {
    await pool.query(await readFile(new URL('../../migrations/billing/001-ledger.sql',import.meta.url),'utf8'));
    const s=new BillingStore(pool);const account=randomUUID();const i=await create(s,account);const proof=transfer(i);
    const results=await Promise.all(Array.from({length:10},()=>s.applyTransfer(account,i.id,proof)));
    assert.equal(results.filter(r=>r.applied).length,1);
    assert.equal((await s.snapshot(account)).balanceUnits,'100.0000');
    assert.equal((await s.snapshot(account)).journal.length,1);
    await assert.rejects(()=>s.invoice('another-account',i.id),/invoice_not_found/);
    const other=await create(s,randomUUID());
    assert.notEqual(other.amountAtomic,i.amountAtomic);
    await assert.rejects(()=>s.applyTransfer(other.accountId,other.id,proof),/transfer_mismatch/);
    // Even an internal erroneous re-binding is stopped by the network-event unique constraint.
    await assert.rejects(()=>s.applyTransfer(other.accountId,other.id,{...transfer(other),eventId:proof.eventId}),/transfer_already_used/);
    assert.equal((await s.snapshot(other.accountId)).balanceUnits,'0.0000');
    const dto=JSON.stringify(await s.snapshot(account));
    assert.doesNotMatch(dto,/actual_cost|actualUsd|provider|accountId|microusd|receipt_id/);
    assert.equal(customerInvoice(i).paymentAmount,'5.'+i.amountAtomic.slice(1));
  }finally{await pool.end();}
});

test('PostgreSQL: exact package and wallet snapshots, creation idempotency, expiry and immutable old rows',options,async()=>{
  const pool=testPool();try {
    const s=new BillingStore(pool);const accountId=randomUUID();const requestId=randomUUID();
    const input={accountId,requestId,packageId:'practice',network:'tron-mainnet' as const,recipient,tokenContract:TRON_USDT};
    const [a,b]=await Promise.all([s.createInvoice(input),s.createInvoice(input)]);
    assert.equal(a.id,b.id);assert.equal(a.unitsAtomic,'4000000');assert.equal(a.baseAmountAtomic,'20000000');
    await assert.rejects(()=>s.createInvoice({...input,packageId:'pro'}),/idempotency_conflict/);
    await assert.rejects(()=>s.applyTransfer(accountId,a.id,{...transfer(a),occurredAt:new Date(Date.parse(a.expiresAt)+1).toISOString()}),/outside_invoice_window/);
    assert.equal((await s.snapshot(accountId)).balanceUnits,'0.0000');
    await pool.query('CREATE TABLE IF NOT EXISTS old_balance_fixture(id int primary key,balance numeric)');
    await pool.query('INSERT INTO old_balance_fixture VALUES(1,123.45) ON CONFLICT DO NOTHING');
    await pool.query(await readFile(new URL('../../migrations/billing/001-ledger.sql',import.meta.url),'utf8'));
    assert.equal((await pool.query('SELECT balance FROM old_balance_fixture WHERE id=1')).rows[0].balance,'123.45');
  }finally{await pool.end();}
});

test('PostgreSQL: a failure inside crediting rolls back proof, invoice, balance and journal together',options,async()=>{
  const pool=testPool();try {
    const s=new BillingStore(pool);const accountId=randomUUID();const i=await create(s,accountId);const proof=transfer(i);
    // A real DB constraint failure after transfer insertion simulates a mid-transaction failure.
    await pool.query("INSERT INTO opus_billing_journal(account_id,event_key,kind,delta_atomic,balance_after_atomic) VALUES($1,$2,'topup',0,0)",[accountId,`invoice:${i.id}`]);
    await assert.rejects(()=>s.applyTransfer(accountId,i.id,proof));
    assert.equal((await s.snapshot(accountId)).balanceUnits,'0.0000');
    assert.equal((await s.invoice(accountId,i.id)).status,'pending');
    assert.equal((await pool.query('SELECT count(*) FROM opus_billing_transfers WHERE invoice_id=$1',[i.id])).rows[0].count,'0');
    await pool.query('DELETE FROM opus_billing_journal WHERE event_key=$1',[`invoice:${i.id}`]);
    assert.equal((await s.applyTransfer(accountId,i.id,proof)).applied,true);
  }finally{await pool.end();}
});

test('PostgreSQL: reservations cannot overspend; $1 costs 100 units; settlement is once-only',options,async()=>{
  const pool=testPool();try {
    const s=new BillingStore(pool);const accountId=randomUUID();const i=await create(s,accountId);await s.applyTransfer(accountId,i.id,transfer(i));
    const attempts=await Promise.allSettled(Array.from({length:5},()=>s.reserve({accountId,requestId:randomUUID(),service:'case.analysis',maxUnits:'30'})));
    assert.equal(attempts.filter(r=>r.status==='fulfilled').length,3);assert.equal((await s.snapshot(accountId)).availableUnits,'10.0000');
    for(const result of attempts)if(result.status==='fulfilled')await s.releaseBeforeExecution(accountId,result.value.id);
    assert.equal((await s.snapshot(accountId)).availableUnits,'100.0000');
    const requestId=randomUUID();const usage=await s.reserve({accountId,requestId,service:'case.analysis',maxUnits:'100'});
    assert.equal((await s.reserve({accountId,requestId,service:'case.analysis',maxUnits:'100'})).created,false);
    const receipt={id:`openrouter:${randomUUID()}`,actualUsd:'1.00'};
    const settles=await Promise.all(Array.from({length:5},()=>s.settle(accountId,usage.id,receipt)));
    assert.equal(settles.filter(value=>value.applied).length,1);assert.equal(settles[0].debitedUnits,'100.0000');
    assert.equal((await s.snapshot(accountId)).balanceUnits,'0.0000');
    await assert.rejects(()=>s.settle(accountId,usage.id,{...receipt,actualUsd:'0.01'}),/receipt_conflict/);
  }finally{await pool.end();}
});

test('PostgreSQL: unapproved cost over a reservation stays for review without silently charging more',options,async()=>{
  const pool=testPool();try {
    const s=new BillingStore(pool);const accountId=randomUUID();const i=await create(s,accountId);await s.applyTransfer(accountId,i.id,transfer(i));
    const usage=await s.reserve({accountId,requestId:randomUUID(),service:'case.analysis',maxUnits:'5'});
    assert.equal((await s.settle(accountId,usage.id,{id:randomUUID(),actualUsd:'0.06'})).state,'review');
    const snapshot=await s.snapshot(accountId);assert.equal(snapshot.balanceUnits,'100.0000');assert.equal(snapshot.reservedUnits,'5.0000');
    await assert.rejects(()=>s.releaseBeforeExecution(accountId,usage.id),/usage_not_releasable/);
  }finally{await pool.end();}
});
