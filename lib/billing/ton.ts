import { Address, beginCell, Cell } from '@ton/core';
import { BillingError, type Invoice, type Verification } from './types.ts';

export const TON_USDT = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs';
export const TON_TRANSFER = 0x0f8a7ea5;
export const TON_NOTIFICATION = 0x7362d09c;
const REFERENCE = /^DO-[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

export function tonMainnetAddress(value: string): Address {
  if (typeof value !== 'string' || value.length > 100) throw new BillingError('invalid_ton_address');
  if (!Address.isRaw(value) && Address.parseFriendly(value).isTestOnly) throw new BillingError('wrong_ton_network');
  const address=Address.parse(value);
  if (address.workChain!==0) throw new BillingError('unsupported_ton_workchain');
  return address;
}
function equalAddress(a: unknown,b: string) {
  try {return typeof a==='string' && tonMainnetAddress(a).equals(tonMainnetAddress(b));}catch{return false;}
}
export function tonTransactionHash(value: string): string {
  if (/^[a-fA-F0-9]{64}$/.test(value))return value.toLowerCase();
  if (!/^[a-zA-Z0-9+/_-]{43}=?$/.test(value))throw new BillingError('invalid_transaction');
  const bytes=Buffer.from(value.replace(/-/g,'+').replace(/_/g,'/'),'base64');
  if (bytes.length!==32 || bytes.toString('base64').replace(/=+$/,'')!==value.replace(/-/g,'+').replace(/_/g,'/').replace(/=+$/,''))throw new BillingError('invalid_transaction');
  return bytes.toString('hex');
}
function validateInvoice(invoice: Invoice) {
  if(invoice.network!=='ton-mainnet' || invoice.asset!=='USDT' || invoice.tokenContract!==TON_USDT)throw new BillingError('wrong_network_or_token');
  if(!REFERENCE.test(invoice.reference) || invoice.reference!==`DO-${invoice.id}`)throw new BillingError('invalid_invoice_reference');
  if(!/^[1-9]\d{0,17}$/.test(invoice.amountAtomic) || invoice.amountAtomic!==invoice.baseAmountAtomic)throw new BillingError('invalid_ton_amount');
  tonMainnetAddress(invoice.recipient);
}
export function tonInvoiceQueryId(invoice: Invoice): bigint {
  if(!REFERENCE.test(invoice.reference))throw new BillingError('invalid_invoice_reference');
  return BigInt(`0x${invoice.id.replace(/-/g,'').slice(0,16)}`);
}

/** Compatible with TON Connect; preparing this object does not connect, sign or broadcast. */
export interface TonPaymentRequest {
  network: '-239'; from: string; validUntil: number;
  messages: Array<{address:string;amount:string;payload:string}>;
}
export function buildTonPaymentRequest(invoice: Invoice,sender: string,senderJettonWallet: string,gasBudgetNano: bigint,now=Date.now()): TonPaymentRequest {
  validateInvoice(invoice);
  if(invoice.status!=='pending' || !Number.isFinite(Date.parse(invoice.createdAt)) || !Number.isFinite(Date.parse(invoice.expiresAt)) || now<Date.parse(invoice.createdAt) || now>=Date.parse(invoice.expiresAt))throw new BillingError('invoice_not_payable',409);
  if(gasBudgetNano<=1n || gasBudgetNano>1_000_000_000n)throw new BillingError('invalid_gas_budget');
  const owner=tonMainnetAddress(sender);const wallet=tonMainnetAddress(senderJettonWallet);
  const comment=beginCell().storeUint(0,32).storeStringTail(invoice.reference).endCell();
  const payload=beginCell().storeUint(TON_TRANSFER,32).storeUint(tonInvoiceQueryId(invoice),64)
    .storeCoins(BigInt(invoice.amountAtomic)) // USDT: six decimals, never toNano(USDT).
    .storeAddress(tonMainnetAddress(invoice.recipient)).storeAddress(owner)
    .storeBit(false).storeCoins(1n).storeBit(true).storeRef(comment).endCell();
  return {network:'-239',from:owner.toRawString(),validUntil:Math.min(Math.floor(Date.parse(invoice.expiresAt)/1000),Math.floor(now/1000)+600),
    messages:[{address:wallet.toString({bounceable:true,urlSafe:true}),amount:gasBudgetNano.toString(),payload:payload.toBoc().toString('base64')}]};
}

export function parseTonNotification(body: string) {
  if(typeof body!=='string' || body.length>8192)throw new BillingError('invalid_notification');
  const cells=Cell.fromBoc(Buffer.from(body,'base64'));
  if(cells.length!==1)throw new BillingError('invalid_notification');
  const s=cells[0].beginParse();
  if(s.loadUint(32)!==TON_NOTIFICATION)throw new BillingError('invalid_notification_opcode');
  const queryId=s.loadUintBig(64);const amount=s.loadCoins();const sender=s.loadAddress();
  const byReference=s.loadBit();const payload=byReference?s.loadRef().beginParse():s;
  if(byReference && (s.remainingBits!==0 || s.remainingRefs!==0))throw new BillingError('invalid_notification');
  let reference: string|null=null;
  if(payload.remainingBits>=32 && payload.loadUint(32)===0)reference=payload.loadStringTail();
  if(reference!==null && (reference.length>80 || !REFERENCE.test(reference)))reference=null;
  return {queryId,amount,sender,reference};
}

/** Toncenter v3 transaction shape, consumed only from the pinned server RPC adapter. */
export interface TonIndexedTransaction {
  account?: string; hash?: string; lt?: string; now?: number; mc_block_seqno?: number; emulated?: boolean;
  description?: {type?:string;aborted?:boolean;destroyed?:boolean;bounce?:unknown;
    compute_ph?:{skipped?:boolean;success?:boolean;exit_code?:number};
    action?:{valid?:boolean;success?:boolean;result_code?:number;no_funds?:boolean}|null};
  in_msg?: {source?:string;destination?:string;bounced?:boolean;message_content?:{body?:string}};
  out_msgs?: unknown[];
}
export interface TonDepositEvidence {
  network: 'ton-mainnet'; master: string; recipient: string; recipientJettonWallet: string;
  latestMasterchainSeqno: number; transaction: TonIndexedTransaction;
}

/** Pure check. Evidence must be obtained by the server, never deserialized from a user's proof. */
export function verifyTonDeposit(invoice: Invoice,hash: string,evidence: TonDepositEvidence): Verification {
  const reject=(reason:string):Verification=>({status:'rejected',reason});
  const pending=(reason:string):Verification=>({status:'pending',reason});
  const review=(reason:string):Verification=>({status:'review',reason});
  try {
    validateInvoice(invoice);const canonicalHash=tonTransactionHash(hash);const tx=evidence.transaction;
    if(evidence.network!=='ton-mainnet' || !equalAddress(evidence.master,TON_USDT) || !equalAddress(evidence.recipient,invoice.recipient))return reject('wrong_network_or_token');
    if(!tx || typeof tx.hash!=='string')return pending('transaction_not_found');
    if(tonTransactionHash(tx.hash)!==canonicalHash || !equalAddress(tx.account,invoice.recipient))return reject('transaction_mismatch');
    const seq=tx.mc_block_seqno;const seconds=tx.now;
    if(tx.emulated!==false || typeof seq!=='number' || !Number.isSafeInteger(seq) || seq<=0 || !Number.isSafeInteger(evidence.latestMasterchainSeqno) || seq>=evidence.latestMasterchainSeqno)return pending('not_masterchain_anchored');
    if(typeof seconds!=='number' || !Number.isSafeInteger(seconds) || seconds<=0 || !/^\d+$/.test(tx.lt??''))return pending('incomplete_receipt');
    const description=tx.description;
    if(!description || description.type!=='ord' || description.aborted!==false || description.destroyed!==false || description.compute_ph?.skipped!==false || description.compute_ph.success!==true || ![0,1].includes(description.compute_ph.exit_code!))return reject('execution_failed');
    if(description.bounce!=null || (description.action && (description.action.valid!==true || description.action.success!==true || description.action.result_code!==0 || description.action.no_funds===true)))return reject('execution_failed');
    const message=tx.in_msg;
    if(!message || message.bounced!==false || !Array.isArray(tx.out_msgs) || tx.out_msgs.length!==0)return reject('bounced_or_outgoing');
    if(!equalAddress(message.destination,invoice.recipient) || !equalAddress(message.source,evidence.recipientJettonWallet))return reject('untrusted_jetton_wallet');
    if(!message.message_content?.body)return review('missing_notification');
    const notification=parseTonNotification(message.message_content.body);
    if(notification.amount!==BigInt(invoice.amountAtomic))return review('transfer_amount_mismatch');
    if(notification.reference===null)return review('missing_reference');
    if(notification.reference!==invoice.reference)return reject('reference_mismatch');
    const at=seconds*1000;
    if(at<Date.parse(invoice.createdAt) || at>Date.parse(invoice.expiresAt))return review('outside_invoice_window');
    return {status:'verified',transfer:{network:'ton-mainnet',eventId:`${canonicalHash}:notification`,transactionId:canonicalHash,
      tokenContract:TON_USDT,recipient:invoice.recipient,amountAtomic:invoice.amountAtomic,occurredAt:new Date(at).toISOString(),reference:notification.reference}};
  }catch(error){return reject(error instanceof BillingError?error.code:'invalid_notification');}
}
