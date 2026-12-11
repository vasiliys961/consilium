import assert from 'node:assert/strict';
import test from 'node:test';
import { randomBytes, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import { BillingModule } from './module.ts';
import { BillingStore } from './store.ts';
import { paymentDestination } from './config.ts';
import { tonEvidenceFixture, tonFixtureJetton, tonFixtureSender, tonNotificationFixture } from './ton-fixtures.ts';
import type { Invoice } from './types.ts';

const database=process.env.OPUS_BILLING_TEST_DATABASE_URL;
test('standalone module: TON invoice → prepared request (no credit) → verified receipt → single credit, without auth library',{skip:!database},async()=>{
  if(!database || !/^opus_billing_test_[a-z0-9_]+$/.test(new URL(database).pathname.slice(1)))throw new Error('test DB required');
  const pool=new Pool({connectionString:database,max:12});
  try {
    await pool.query(await readFile(new URL('../../migrations/billing/001-ledger.sql',import.meta.url),'utf8'));
    const store=new BillingStore(pool);let current:Invoice|null=null;const hash=randomBytes(32).toString('hex');let missingReference=false;
    const module=new BillingModule({store,destination:paymentDestination,verifyTron:async()=>{throw new Error('TON must not call TRON');},ton:{
      jettonWallet:async()=>tonFixtureJetton,latestMasterchainSeqno:async()=>101,
      transaction:async()=>{assert.ok(current);const receipt=tonEvidenceFixture(current,hash).transaction;if(missingReference)receipt.in_msg!.message_content!.body=tonNotificationFixture(current,null);return receipt;},
    }});
    const subject={accountId:`ton-${randomUUID()}`};const other={accountId:`ton-${randomUUID()}`};
    const invoice=await module.createInvoice(subject,{requestId:randomUUID(),packageId:'start',network:'ton-mainnet'});
    const second=await module.createInvoice(other,{requestId:randomUUID(),packageId:'start',network:'ton-mainnet'});
    assert.equal(invoice.amountAtomic,'5000000');assert.equal(second.amountAtomic,invoice.amountAtomic);assert.notEqual(invoice.reference,second.reference);current=invoice;
    await module.tonPaymentRequest(subject,invoice.id,tonFixtureSender,50_000_000n,Date.parse(invoice.createdAt)+1000);
    assert.equal((await module.balance(subject)).balanceUnits,'0.0000');
    await assert.rejects(()=>module.tonPaymentRequest(other,invoice.id,tonFixtureSender,50_000_000n),/invoice_not_found/);
    missingReference=true;assert.equal((await module.verifyPayment(subject,invoice.id,hash)).verification.status,'review');
    assert.equal((await module.balance(subject)).balanceUnits,'0.0000');missingReference=false;
    const results=await Promise.all(Array.from({length:8},()=>module.verifyPayment(subject,invoice.id,hash)));
    assert.equal(results.filter(result=>result.applied).length,1);assert.equal((await module.balance(subject)).balanceUnits,'100.0000');
    assert.equal((await module.balance(other)).balanceUnits,'0.0000');
    await assert.rejects(()=>store.applyTransfer(other.accountId,second.id,{network:'ton-mainnet',eventId:`${hash}:notification`,transactionId:hash,tokenContract:second.tokenContract,recipient:second.recipient,amountAtomic:second.amountAtomic,occurredAt:new Date(Date.parse(second.createdAt)+1000).toISOString(),reference:second.reference}),/transfer_already_used/);
    assert.equal((await module.balance(subject)).journal.length,1);
  }finally{await pool.end();}
});
