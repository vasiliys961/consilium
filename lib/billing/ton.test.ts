import assert from 'node:assert/strict';
import test from 'node:test';
import { Address, Cell } from '@ton/core';
import { buildTonPaymentRequest, parseTonNotification, TON_TRANSFER, tonInvoiceQueryId, tonMainnetAddress, tonTransactionHash, verifyTonDeposit, type TonDepositEvidence } from './ton.ts';
import { tonEvidenceFixture, tonFixtureInvoice, tonFixtureJetton, tonFixtureSender, tonNotificationFixture } from './ton-fixtures.ts';
import { paymentDestination, recipientConfig } from './config.ts';

test('TON request encodes $5 as 5,000,000 USDT atoms, forwards notification gas and binds the comment',()=>{
  const invoice=tonFixtureInvoice();const request=buildTonPaymentRequest(invoice,tonFixtureSender,tonFixtureJetton,50_000_000n,Date.parse(invoice.createdAt)+1000);
  assert.equal(request.network,'-239');assert.equal(request.from,tonFixtureSender);assert.equal(request.messages[0].amount,'50000000');
  assert.ok(Address.parse(request.messages[0].address).equals(Address.parse(tonFixtureJetton)));
  const s=Cell.fromBase64(request.messages[0].payload).beginParse();
  assert.equal(s.loadUint(32),TON_TRANSFER);assert.equal(s.loadUintBig(64),tonInvoiceQueryId(invoice));
  assert.equal(s.loadCoins(),5_000_000n);assert.ok(s.loadAddress().equals(Address.parse(invoice.recipient)));assert.ok(s.loadAddress().equals(Address.parse(tonFixtureSender)));
  assert.equal(s.loadBit(),false);assert.equal(s.loadCoins(),1n);assert.equal(s.loadBit(),true);
  const comment=s.loadRef().beginParse();assert.equal(comment.loadUint(32),0);assert.equal(comment.loadStringTail(),invoice.reference);
  assert.equal(s.remainingBits,0);assert.equal(s.remainingRefs,0);assert.ok(request.validUntil<=Date.parse(invoice.expiresAt)/1000);
});

test('TON address/network/expiry validation refuses mainnet requests with testnet addresses or expired invoices',()=>{
  const invoice=tonFixtureInvoice();
  const testnet=Address.parse(tonFixtureSender).toString({testOnly:true});
  assert.throws(()=>tonMainnetAddress(testnet),/wrong_ton_network/);
  assert.throws(()=>buildTonPaymentRequest({...invoice,status:'paid'},tonFixtureSender,tonFixtureJetton,50_000_000n,Date.parse(invoice.createdAt)+1000),/invoice_not_payable/);
  assert.throws(()=>buildTonPaymentRequest(invoice,tonFixtureSender,tonFixtureJetton,50_000_000n,Date.parse(invoice.expiresAt)),/invoice_not_payable/);
  assert.throws(()=>buildTonPaymentRequest(invoice,tonFixtureSender,tonFixtureJetton,0n,Date.parse(invoice.createdAt)+1000),/invalid_gas_budget/);
  const env={...process.env,OPUS_BILLING_ENABLED:'1',OPUS_PAYMENT_WALLETS_CONFIRMED:'1',OPUS_TON_PAYMENTS_ENABLED:'0'};
  assert.equal(paymentDestination('ton-mainnet',env).recipient,invoice.recipient);
  assert.throws(()=>recipientConfig('ton-mainnet',env),/network_not_enabled/);
});

test('TON accepts a canonical received notification in an anchored successful transaction, inline or referenced',()=>{
  const invoice=tonFixtureInvoice();const evidence=tonEvidenceFixture(invoice);const hash='12'.repeat(32);
  const result=verifyTonDeposit(invoice,hash,evidence);assert.equal(result.status,'verified');
  if(result.status==='verified'){assert.equal(result.transfer.reference,invoice.reference);assert.equal(result.transfer.eventId,`${hash}:notification`);assert.equal(result.transfer.amountAtomic,'5000000');}
  evidence.transaction.in_msg!.message_content!.body=tonNotificationFixture(invoice,invoice.reference,false);
  assert.equal(verifyTonDeposit(invoice,hash,evidence).status,'verified');
  assert.equal(parseTonNotification(tonNotificationFixture(invoice)).amount,5_000_000n);
  assert.equal(tonTransactionHash(evidence.transaction.hash!),hash);
  assert.equal(tonTransactionHash(Buffer.from(hash,'hex').toString('base64url')),hash);
  assert.throws(()=>tonTransactionHash('wallet-boc-is-not-a-transaction-hash'),/invalid_transaction/);
});

test('TON refuses fake source/master, bounced or failed execution, emulated and unanchored transactions',()=>{
  const invoice=tonFixtureInvoice();const hash='12'.repeat(32);
  const rejected:Array<(e:TonDepositEvidence)=>void>=[
    e=>{e.master=tonFixtureSender;},e=>{e.transaction.in_msg!.source=tonFixtureSender;},
    e=>{e.transaction.in_msg!.bounced=true;},e=>{e.transaction.out_msgs=[{}];},
    e=>{e.transaction.description!.aborted=true;},e=>{e.transaction.description!.compute_ph!.success=false;},
    e=>{e.transaction.description!.action={valid:true,success:false,result_code:37};},
    e=>{e.transaction.account=tonFixtureSender;},e=>{e.transaction.hash='34'.repeat(32);},
    e=>{e.transaction.in_msg!.message_content!.body='not-a-boc';},
  ];
  for(const mutate of rejected){const evidence=tonEvidenceFixture(invoice);mutate(evidence);assert.equal(verifyTonDeposit(invoice,hash,evidence).status,'rejected');}
  for(const mutate of [(e:TonDepositEvidence)=>{e.transaction.emulated=true;},(e:TonDepositEvidence)=>{e.latestMasterchainSeqno=100;},(e:TonDepositEvidence)=>{delete e.transaction.mc_block_seqno;}]) {
    const evidence=tonEvidenceFixture(invoice);mutate(evidence);assert.equal(verifyTonDeposit(invoice,hash,evidence).status,'pending');
  }
});

test('TON funds with missing comment, incorrect amount or late time require review and never auto-credit',()=>{
  const invoice=tonFixtureInvoice();const hash='12'.repeat(32);
  const noComment=tonEvidenceFixture(invoice);noComment.transaction.in_msg!.message_content!.body=tonNotificationFixture(invoice,null);
  assert.deepEqual(verifyTonDeposit(invoice,hash,noComment),{status:'review',reason:'missing_reference'});
  const badAmount=tonEvidenceFixture(invoice);badAmount.transaction.in_msg!.message_content!.body=tonNotificationFixture({...invoice,amountAtomic:'4999999'});
  assert.equal(verifyTonDeposit(invoice,hash,badAmount).status,'review');
  const late=tonEvidenceFixture(invoice);late.transaction.now=Date.parse(invoice.expiresAt)/1000+1;
  assert.equal(verifyTonDeposit(invoice,hash,late).status,'review');
  const other=tonEvidenceFixture(invoice);other.transaction.in_msg!.message_content!.body=tonNotificationFixture(invoice,'DO-12345678-9abc-4def-8abc-123456789abd');
  assert.deepEqual(verifyTonDeposit(invoice,hash,other),{status:'rejected',reason:'reference_mismatch'});
});
