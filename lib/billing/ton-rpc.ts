import { beginCell } from '@ton/core';
import { TonClient } from '@ton/ton';
import { BillingError, type Invoice, type Verification } from './types.ts';
import { buildTonPaymentRequest, TON_USDT, tonMainnetAddress, tonTransactionHash, verifyTonDeposit, type TonIndexedTransaction } from './ton.ts';

/** Read-only ports. No wallet signer, private key, sendTransaction or broadcast method. */
export interface TonReadPort {
  jettonWallet(owner:string):Promise<string>;
  latestMasterchainSeqno():Promise<number>;
  transaction(recipient:string,hash:string):Promise<TonIndexedTransaction|null>;
}
export function toncenterReadPort(apiKey?:string,fetcher:typeof fetch=fetch):TonReadPort {
  const client=new TonClient({endpoint:'https://toncenter.com/api/v2/jsonRPC',apiKey,timeout:12_000});
  // The keyless API allows 1 request/sec. Share one port instance in the host process.
  let tail=Promise.resolve();let nextRead=0;
  function read<T>(work:()=>Promise<T>):Promise<T> {
    if(apiKey)return work();
    const result=tail.then(async()=>{const delay=nextRead-Date.now();if(delay>0)await new Promise<void>(resolve=>setTimeout(resolve,delay));nextRead=Date.now()+1100;return work();});
    tail=result.then(()=>undefined,()=>undefined);return result;
  }
  return {
    async jettonWallet(owner) {
      const result=await read(()=>client.runMethod(tonMainnetAddress(TON_USDT),'get_wallet_address',[{type:'slice',cell:beginCell().storeAddress(tonMainnetAddress(owner)).endCell()}]));
      return result.stack.readAddress().toRawString();
    },
    async latestMasterchainSeqno() {return (await read(()=>client.getMasterchainInfo())).latestSeqno;},
    async transaction(recipient,hash) {
      const url=new URL('https://toncenter.com/api/v3/transactions');
      url.searchParams.set('account',tonMainnetAddress(recipient).toRawString());url.searchParams.set('hash',Buffer.from(tonTransactionHash(hash),'hex').toString('base64'));url.searchParams.set('limit','1');
      const response=await read(()=>fetcher(url,{headers:apiKey?{'X-API-Key':apiKey}:undefined,signal:AbortSignal.timeout(12_000),cache:'no-store'}));
      if(!response.ok)throw new BillingError('rpc_unavailable',503);
      const body=await response.json();
      if(!Array.isArray(body.transactions) || body.transactions.length>1)throw new BillingError('incomplete_rpc_response',503);
      return body.transactions[0]??null;
    },
  };
}

export async function verifyTon(invoice:Invoice,hash:string,rpc:TonReadPort):Promise<Verification> {
  if(invoice.network!=='ton-mainnet' || invoice.tokenContract!==TON_USDT)return {status:'rejected',reason:'wrong_network_or_token'};
  let canonicalHash:string;
  try{canonicalHash=tonTransactionHash(hash);tonMainnetAddress(invoice.recipient);}catch{return {status:'rejected',reason:'invalid_transaction'};}
  try {
    const transaction=await rpc.transaction(invoice.recipient,canonicalHash);
    if(!transaction)return {status:'pending',reason:'transaction_not_found'};
    const [recipientJettonWallet,latestMasterchainSeqno]=await Promise.all([rpc.jettonWallet(invoice.recipient),rpc.latestMasterchainSeqno()]);
    return verifyTonDeposit(invoice,canonicalHash,{network:'ton-mainnet',master:TON_USDT,recipient:invoice.recipient,recipientJettonWallet,latestMasterchainSeqno,transaction});
  }catch{return {status:'pending',reason:'rpc_unavailable'};}
}

/** Resolve the SENDER's USDT wallet from the allowlisted master. No browser-supplied wallet. */
export async function prepareTonPayment(invoice:Invoice,sender:string,gasBudgetNano:bigint,rpc:TonReadPort,now=Date.now()) {
  if(invoice.network!=='ton-mainnet' || invoice.tokenContract!==TON_USDT)throw new BillingError('wrong_network_or_token');
  const owner=tonMainnetAddress(sender).toRawString();
  const wallet=await rpc.jettonWallet(owner);
  return buildTonPaymentRequest(invoice,owner,wallet,gasBudgetNano,now);
}
