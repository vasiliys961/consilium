import assert from 'node:assert/strict';
import test from 'node:test';
import { TRON_USDT, tronHex, verifySolidTronReceipt, verifyTron } from './tron.ts';
import type { Invoice } from './types.ts';

const hash='ab'.repeat(32);
const at=Date.UTC(2026,11,1,9,0);
export const invoice:Invoice={
  id:'00000000-0000-4000-8000-000000000001',accountId:'alice',packageId:'start',network:'tron-mainnet',asset:'USDT',
  tokenContract:TRON_USDT,recipient:'TMvGdELxrB8vgREjGPcwg8JDStMM7LT9Zs',
  baseAmountAtomic:'5000000',amountAtomic:'5000123',unitsAtomic:'1000000',tariffVersion:'v1',reference:'DO-test',status:'pending',
  createdAt:new Date(at).toISOString(),expiresAt:new Date(at+30*60_000).toISOString(),
};
function receipt() {return {id:hash,blockNumber:123,blockTimeStamp:at+10_000,receipt:{result:'SUCCESS'},log:[{
  address:tronHex(TRON_USDT),topics:['ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef','1'.padStart(64,'0'),tronHex(invoice.recipient).padStart(64,'0')],
  data:BigInt(invoice.amountAtomic).toString(16).padStart(64,'0'),
}]};}
test('TRON proof requires solid execution, official contract and the precise invoice amount',()=>{
  const result=verifySolidTronReceipt(invoice,hash,receipt());
  assert.equal(result.status,'verified');
  if(result.status==='verified') {assert.equal(result.transfer.eventId,`${hash}:0`);assert.equal(result.transfer.amountAtomic,'5000123');}
  assert.equal(verifySolidTronReceipt(invoice,hash,{}).status,'pending');
  for(const mutate of [
    (r:ReturnType<typeof receipt>)=>{r.receipt.result='FAILED';},
    (r:ReturnType<typeof receipt>)=>{r.log[0].address='a'.repeat(40);},
    (r:ReturnType<typeof receipt>)=>{r.log[0].topics[2]='b'.repeat(64);},
    (r:ReturnType<typeof receipt>)=>{r.log[0].data=(5_000_000n).toString(16).padStart(64,'0');},
    (r:ReturnType<typeof receipt>)=>{r.id='c'.repeat(64);},
  ]) {const r=receipt();mutate(r);assert.equal(verifySolidTronReceipt(invoice,hash,r).status,'rejected');}
  const fakeToken=receipt();Object.assign(fakeToken.log[0],{symbol:'USDT',address:'f'.repeat(40)});
  assert.equal(verifySolidTronReceipt(invoice,hash,fakeToken).status,'rejected');
  assert.equal(verifySolidTronReceipt(invoice,hash,{...receipt(),result:'FAILED'}).status,'rejected');
});
test('old and late receipts need review; malformed address and hash do not pass',()=>{
  assert.equal(verifySolidTronReceipt(invoice,hash,{...receipt(),blockTimeStamp:at-1}).status,'review');
  assert.equal(verifySolidTronReceipt(invoice,hash,{...receipt(),blockTimeStamp:at+60*60_000}).status,'review');
  assert.equal(verifySolidTronReceipt(invoice,'bad',receipt()).status,'rejected');
  assert.throws(()=>tronHex(invoice.recipient.slice(0,-1)+'a'));
});
test('RPC adapter pins SolidityNode, ignores unknown/failing RPC responses',async()=>{
  let url='';let body='';
  const fake:typeof fetch=async(input,init)=>{url=String(input);body=String(init?.body);return Response.json(receipt());};
  assert.equal((await verifyTron(invoice,hash,undefined,fake)).status,'verified');
  assert.equal(url,'https://api.trongrid.io/walletsolidity/gettransactioninfobyid');assert.deepEqual(JSON.parse(body),{value:hash});
  assert.equal((await verifyTron(invoice,hash,undefined,async()=>new Response('',{status:429}))).status,'pending');
  assert.equal((await verifyTron(invoice,hash,undefined,async()=>{throw new Error('RPC failed');})).status,'pending');
});
