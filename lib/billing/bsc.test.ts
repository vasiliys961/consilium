import assert from 'node:assert/strict';
import test from 'node:test';
import { bscAddress, BSC_RPC, BSC_USDT, verifyBsc, verifyBscEvidence } from './bsc.ts';
import { bscPaymentUri, formatPaymentAtoms } from './networks.ts';
import { paymentDestination, recipientConfig } from './config.ts';
import { customerInvoice } from './store.ts';
import { bscEvidenceFixture, bscFixtureHash, bscFixtureInvoice } from './bsc-fixtures.ts';

test('BSC: owner address checksum, gated destination, 18 decimal amounts and network-bound token QR',()=>{
  const invoice=bscFixtureInvoice();
  assert.equal(bscAddress('0x60ADf473c217311eA832a48cA5e3Fe628Bd77950'),invoice.recipient);
  assert.throws(()=>bscAddress('0x60ADf473c217311eA832a48cA5e3Fe628Bd77951'),/checksum/);
  assert.throws(()=>bscAddress(`0x${'0'.repeat(40)}`));
  const env={NODE_ENV:'test' as const,OPUS_BILLING_ENABLED:'1',OPUS_PAYMENT_WALLETS_CONFIRMED:'1'};
  assert.throws(()=>recipientConfig('bsc-mainnet',env),/network_not_enabled/);
  assert.deepEqual(recipientConfig('bsc-mainnet',{...env,OPUS_BSC_PAYMENTS_ENABLED:'1'}),{recipient:invoice.recipient,tokenContract:BSC_USDT});
  assert.throws(()=>recipientConfig('bsc-mainnet',{NODE_ENV:'test',OPUS_BSC_PAYMENTS_ENABLED:'1'}),/billing_disabled/);
  assert.equal(paymentDestination('bsc-mainnet',{NODE_ENV:'test'}).recipient,invoice.recipient);
  assert.equal(formatPaymentAtoms(invoice.amountAtomic,'bsc-mainnet'),'50.001234');
  const dto=customerInvoice(invoice);
  assert.equal(dto.priceUsd,'50.000000');assert.equal(dto.paymentAmount,'50.001234');assert.equal(dto.referenceAdjustment,'0.001234');
  assert.equal(dto.paymentRequest,`ethereum:${BSC_USDT}@56/transfer?address=${invoice.recipient}&uint256=50001234000000000000`);
  assert.throws(()=>bscPaymentUri({...invoice,network:'tron-mainnet'}));
  assert.throws(()=>bscPaymentUri({...invoice,tokenContract:`0x${'f'.repeat(40)}`}));
});

test('BSC: successful finalized canonical Transfer produces the actual log index as a replay key',()=>{
  const invoice=bscFixtureInvoice();const evidence=bscEvidenceFixture(invoice);
  const proof=verifyBscEvidence(invoice,bscFixtureHash,evidence);
  assert.equal(proof.status,'verified');
  if(proof.status==='verified') {assert.equal(proof.transfer.eventId,`${bscFixtureHash}:7`);assert.equal(proof.transfer.amountAtomic,invoice.amountAtomic);assert.equal(proof.transfer.recipient,invoice.recipient);}
});

test('BSC: wrong chain, fake USDT symbol/contract, wrong recipient/amount, failed execution and old payments never verify',()=>{
  const invoice=bscFixtureInvoice();
  const rejected=(mutate:(e:ReturnType<typeof bscEvidenceFixture>)=>void,status='rejected')=>{const e=bscEvidenceFixture(invoice);mutate(e);assert.equal(verifyBscEvidence(invoice,bscFixtureHash,e).status,status);};
  rejected(e=>{e.chainId='0x61';});
  rejected(e=>{e.receipt.status='0x0';});
  rejected(e=>{e.receipt.transactionHash=`0x${'d'.repeat(64)}`;});
  rejected(e=>{e.receipt.logs[0].address=`0x${'f'.repeat(40)}`;Object.assign(e.receipt.logs[0],{symbol:'USDT',name:'Tether USD'});});
  rejected(e=>{e.receipt.logs[0].topics[2]=`0x${'f'.repeat(64)}`;});
  rejected(e=>{e.receipt.logs[0].data=`0x${(BigInt(invoice.amountAtomic)-1n).toString(16).padStart(64,'0')}`;});
  rejected(e=>{e.block.timestamp=`0x${(BigInt(Date.parse(invoice.createdAt)/1000)-1n).toString(16)}`;},'review');
  rejected(e=>{e.block.timestamp=`0x${(BigInt(Date.parse(invoice.expiresAt)/1000)+1n).toString(16)}`;},'review');
  assert.equal(verifyBscEvidence({...invoice,network:'tron-mainnet'},bscFixtureHash,bscEvidenceFixture(invoice)).status,'rejected');
});

test('BSC: missing finality, canonical mismatch, removed or malformed logs fail closed',()=>{
  const invoice=bscFixtureInvoice();
  const pending=(mutate:(e:ReturnType<typeof bscEvidenceFixture>)=>void)=>{const e=bscEvidenceFixture(invoice);mutate(e);assert.equal(verifyBscEvidence(invoice,bscFixtureHash,e).status,'pending');};
  pending(e=>{e.finalized.number='0xff';});
  pending(e=>{e.finalized.hash='bad';});
  pending(e=>{e.block.hash=`0x${'f'.repeat(64)}`;});
  pending(e=>{e.block.number='0x101';});
  pending(e=>{e.receipt.logs[0].removed=true;});
  pending(e=>{e.receipt.logs[0].transactionHash=`0x${'d'.repeat(64)}`;});
  pending(e=>{e.receipt.logs[0].logIndex='0x00';});
  pending(e=>{e.receipt.logs.push({...e.receipt.logs[0]});});
  assert.equal(verifyBscEvidence(invoice,bscFixtureHash,{chainId:'0x38',receipt:null,block:null,finalized:null}).status,'pending');
});

test('BSC RPC: fixed read-only endpoint, chain check, canonical block and finalized tag, never broadcast',async()=>{
  const invoice=bscFixtureInvoice();const evidence=bscEvidenceFixture(invoice);const methods:string[]=[];
  const fetcher:typeof fetch=async(input,init)=>{
    assert.equal(String(input),BSC_RPC);assert.equal(init?.redirect,'error');
    const body=JSON.parse(String(init?.body));methods.push(body.method);
    let result:unknown;
    if(body.method==='eth_chainId')result=evidence.chainId;
    else if(body.method==='eth_getTransactionReceipt'){assert.deepEqual(body.params,[bscFixtureHash]);result=evidence.receipt;}
    else {assert.equal(body.method,'eth_getBlockByNumber');result=body.params[0]==='finalized'?evidence.finalized:evidence.block;}
    return Response.json({jsonrpc:'2.0',id:1,result});
  };
  assert.equal((await verifyBsc(invoice,bscFixtureHash,fetcher)).status,'verified');
  assert.deepEqual(methods,['eth_chainId','eth_getTransactionReceipt','eth_getBlockByNumber','eth_getBlockByNumber']);
  assert.equal((await verifyBsc(invoice,bscFixtureHash,async()=>Response.json({jsonrpc:'2.0',id:1,error:{message:'private RPC error'}}))).status,'pending');
  assert.equal((await verifyBsc(invoice,bscFixtureHash,async()=>{throw new Error('RPC failed');})).status,'pending');
  assert.equal((await verifyBsc(invoice,bscFixtureHash,async()=>new Response(' '.repeat(2*1024*1024+1)))).status,'pending');
  assert.equal((await verifyBsc(invoice,'not-a-hash',async()=>{throw new Error('must not fetch');})).status,'rejected');
});
