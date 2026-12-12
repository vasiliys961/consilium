import { billingEnabled, recipientConfig } from './config.ts';
import { billingOrigin, requireBillingAccount } from './auth.ts';
import { billingPool } from './db.ts';
import { BillingStore, customerInvoice } from './store.ts';
import { PACKAGES, TARIFF_VERSION } from './money.ts';
import { BillingError } from './types.ts';
import { verifyBsc } from './bsc.ts';
import type { PaymentNetwork } from './types.ts';
import { verifyTron } from './tron.ts';

export function billingResponse(data: unknown,status=200) { return Response.json(data,{status,headers:{'Cache-Control':'no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}}); }
export function billingFailure(error: unknown) {
  if (error instanceof BillingError) return billingResponse({error:error.code},error.status);
  // Never send RPC payloads, database errors, credentials or provider cost to a client.
  return billingResponse({error:'billing_unavailable'},503);
}
async function bodyOf(request: Request): Promise<Record<string,unknown>> {
  if (request.headers.get('origin')!==billingOrigin() || request.headers.get('sec-fetch-site')==='cross-site') throw new BillingError('invalid_origin',403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new BillingError('invalid_content_type',415);
  const reader=request.body?.getReader();
  if (!reader) throw new BillingError('invalid_request');
  let length=0; const chunks:Uint8Array[]=[];
  try {
    while (true) { const part=await reader.read();if(part.done)break;length+=part.value.byteLength;if(length>4096){await reader.cancel();throw new BillingError('request_too_large',413);}chunks.push(part.value); }
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body!=='object' || Array.isArray(body)) throw new Error();
    return body;
  } catch(error) { if(error instanceof BillingError)throw error;throw new BillingError('invalid_json'); }
  finally { reader.releaseLock(); }
}

export async function getBillingState(request: Request) {
  try {
    if (!billingEnabled()) return billingResponse({enabled:false,packages:PACKAGES,tariffVersion:TARIFF_VERSION});
    const account=await requireBillingAccount(request);
    const snapshot=await new BillingStore(billingPool()).snapshot(account);
    const networks:PaymentNetwork[]=[];
    for(const network of ['tron-mainnet','bsc-mainnet'] as const) {try {recipientConfig(network);networks.push(network);} catch {}}
    return billingResponse({enabled:true,paymentsAvailable:networks.length>0,networks,packages:PACKAGES,tariffVersion:TARIFF_VERSION,...snapshot});
  } catch(error) { return billingFailure(error); }
}

export async function postInvoice(request: Request) {
  try {
    const account=await requireBillingAccount(request);
    const body=await bodyOf(request);
    if (typeof body.packageId!=='string' || typeof body.requestId!=='string' || (body.network!=='tron-mainnet' && body.network!=='bsc-mainnet')) throw new BillingError('invalid_request');
    // Both price and wallet come from server settings, never browser-supplied values.
    const config=recipientConfig(body.network);
    const store=new BillingStore(billingPool());
    await store.limit(account,'create',12);
    const invoice=await store.createInvoice({accountId:account,requestId:body.requestId,packageId:body.packageId,network:body.network,...config});
    return billingResponse({invoice:customerInvoice(invoice)},201);
  } catch(error) { return billingFailure(error); }
}

export async function postVerify(request: Request) {
  try {
    const account=await requireBillingAccount(request);
    const body=await bodyOf(request);
    if (typeof body.invoiceId!=='string' || typeof body.transactionId!=='string' || !/^(?:0x)?[a-fA-F0-9]{64}$/.test(body.transactionId)) throw new BillingError('invalid_transaction');
    const store=new BillingStore(billingPool());
    const invoice=await store.invoice(account,body.invoiceId);
    await store.limit(account,'verify',60);
    if(invoice.network!=='tron-mainnet' && invoice.network!=='bsc-mainnet')throw new BillingError('network_not_enabled',503);
    recipientConfig(invoice.network);
    const proof=invoice.network==='bsc-mainnet'?await verifyBsc(invoice,body.transactionId):await verifyTron(invoice,body.transactionId,process.env.OPUS_TRONGRID_API_KEY);
    if (proof.status!=='verified') return billingResponse({verification:proof},proof.status==='rejected'?422:202);
    const application=await store.applyTransfer(account,invoice.id,proof.transfer);
    return billingResponse({verification:{status:'verified'},...application});
  } catch(error) { return billingFailure(error); }
}
