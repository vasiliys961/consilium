import assert from 'node:assert/strict';
import test from 'node:test';
import { Address } from '@ton/core';
import { prepareTonPayment, toncenterReadPort, verifyTon, type TonReadPort } from './ton-rpc.ts';
import { tonEvidenceFixture, tonFixtureInvoice, tonFixtureJetton, tonFixtureSender } from './ton-fixtures.ts';

test('TON server resolves the sender wallet for preparation and the recipient wallet for receipt verification',async()=>{
  const invoice=tonFixtureInvoice();const evidence=tonEvidenceFixture(invoice);const owners:string[]=[];
  const rpc:TonReadPort={jettonWallet:async owner=>{owners.push(owner);return tonFixtureJetton;},latestMasterchainSeqno:async()=>101,transaction:async()=>evidence.transaction};
  const request=await prepareTonPayment(invoice,tonFixtureSender,50_000_000n,rpc,Date.parse(invoice.createdAt)+1000);
  assert.equal(owners[0],tonFixtureSender);assert.equal(request.network,'-239');
  assert.equal((await verifyTon(invoice,'12'.repeat(32),rpc)).status,'verified');assert.equal(owners[1],invoice.recipient);
  assert.equal((await verifyTon(invoice,'12'.repeat(32),{...rpc,transaction:async()=>null})).status,'pending');
  assert.equal((await verifyTon(invoice,'12'.repeat(32),{...rpc,jettonWallet:async()=>{throw new Error('RPC unavailable');}})).status,'pending');
});

test('TON RPC pins host, recipient and canonical hash; HTTP failures and malformed responses cannot be proof',async()=>{
  const invoice=tonFixtureInvoice();const evidence=tonEvidenceFixture(invoice);let seen='';
  const rpc=toncenterReadPort(undefined,async(input)=>{seen=String(input);return Response.json({transactions:[evidence.transaction]});});
  assert.deepEqual(await rpc.transaction(invoice.recipient,'12'.repeat(32)),evidence.transaction);
  const url=new URL(seen);assert.equal(url.origin,'https://toncenter.com');assert.equal(url.pathname,'/api/v3/transactions');
  assert.equal(url.searchParams.get('account'),Address.parse(invoice.recipient).toRawString());assert.equal(url.searchParams.get('hash'),evidence.transaction.hash);
  await assert.rejects(()=>toncenterReadPort(undefined,async()=>new Response('',{status:429})).transaction(invoice.recipient,'12'.repeat(32)),/rpc_unavailable/);
  await assert.rejects(()=>toncenterReadPort(undefined,async()=>Response.json({boc:'signed only'})).transaction(invoice.recipient,'12'.repeat(32)),/incomplete_rpc_response/);
});
