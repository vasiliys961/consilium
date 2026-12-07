/** Synthetic notification fixtures; no real user, payment or private key. */
import { Address, beginCell } from '@ton/core';
import { TON_NOTIFICATION, TON_USDT, tonInvoiceQueryId, type TonDepositEvidence } from './ton.ts';
import type { Invoice } from './types.ts';
export const tonFixtureSender=new Address(0,Buffer.alloc(32,0x21)).toRawString();
export const tonFixtureJetton=new Address(0,Buffer.alloc(32,0x42)).toRawString();
export function tonFixtureInvoice():Invoice {
  return {id:'12345678-9abc-4def-8abc-123456789abc',accountId:'synthetic-ton',packageId:'start',network:'ton-mainnet',asset:'USDT',tokenContract:TON_USDT,
    recipient:'UQAJJILVUXiNGDM2JY4Qdz5DmPya9aP_vFOodbc8p_FWxxSl',baseAmountAtomic:'5000000',amountAtomic:'5000000',unitsAtomic:'1000000',tariffVersion:'v1',
    reference:'DO-12345678-9abc-4def-8abc-123456789abc',status:'pending',createdAt:'2026-12-01T10:00:00.000Z',expiresAt:'2026-12-01T10:30:00.000Z'};
}
export function tonNotificationFixture(invoice:Invoice,reference:string|null=invoice.reference,byReference=true) {
  const b=beginCell().storeUint(TON_NOTIFICATION,32).storeUint(tonInvoiceQueryId(invoice),64).storeCoins(BigInt(invoice.amountAtomic)).storeAddress(Address.parse(tonFixtureSender));
  if(byReference)b.storeBit(true).storeRef(reference===null?beginCell().endCell():beginCell().storeUint(0,32).storeStringTail(reference).endCell());
  else {b.storeBit(false);if(reference!==null)b.storeUint(0,32).storeStringTail(reference);}
  return b.endCell().toBoc().toString('base64');
}
export function tonEvidenceFixture(invoice:Invoice,hash='12'.repeat(32)):TonDepositEvidence {
  return {network:'ton-mainnet',master:TON_USDT,recipient:invoice.recipient,recipientJettonWallet:tonFixtureJetton,latestMasterchainSeqno:101,
    transaction:{account:Address.parse(invoice.recipient).toRawString(),hash:Buffer.from(hash,'hex').toString('base64'),lt:'999999999999',now:Math.floor(Date.parse(invoice.createdAt)/1000)+5,mc_block_seqno:100,emulated:false,
      description:{type:'ord',aborted:false,destroyed:false,compute_ph:{skipped:false,success:true,exit_code:0}},
      in_msg:{source:tonFixtureJetton,destination:invoice.recipient,bounced:false,message_content:{body:tonNotificationFixture(invoice)}},out_msgs:[]}};
}
