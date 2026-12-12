import type { BillingStore } from './store.ts';
import { BillingError, type Invoice, type PaymentNetwork, type Verification } from './types.ts';
import { prepareTonPayment, verifyTon, type TonReadPort } from './ton-rpc.ts';

/** Resolved by a trusted server adapter later. NEVER deserialize this subject from request JSON. */
export interface BillingSubject { accountId:string }
export interface BillingIdentityAdapter {resolveSubject(request:Request):Promise<BillingSubject|null>}
export interface BillingModulePorts {
  store:BillingStore;
  destination(network:PaymentNetwork):{recipient:string;tokenContract:string};
  verifyTron(invoice:Invoice,transactionId:string):Promise<Verification>;
  ton:TonReadPort;
  verifyBsc?(invoice:Invoice,transactionId:string):Promise<Verification>;
}

/** Server facade independent of Better Auth, cookies, UI and the clinical workstation. */
export class BillingModule {
  private readonly ports:BillingModulePorts;
  constructor(ports:BillingModulePorts) {this.ports=ports;}
  private account(subject:BillingSubject) {
    if(!subject.accountId || subject.accountId.length>200)throw new BillingError('invalid_account');
    return subject.accountId;
  }
  createInvoice(subject:BillingSubject,input:{requestId:string;packageId:string;network:PaymentNetwork}) {
    return this.ports.store.createInvoice({...input,accountId:this.account(subject),...this.ports.destination(input.network)});
  }
  balance(subject:BillingSubject) {return this.ports.store.snapshot(this.account(subject));}
  async tonPaymentRequest(subject:BillingSubject,invoiceId:string,sender:string,gasBudgetNano:bigint,now=Date.now()) {
    const invoice=await this.ports.store.invoice(this.account(subject),invoiceId);
    return prepareTonPayment(invoice,sender,gasBudgetNano,this.ports.ton,now);
  }
  async verifyPayment(subject:BillingSubject,invoiceId:string,transactionId:string) {
    // TON requires the recipient notification's transaction hash, not sender tx or wallet BoC.
    const accountId=this.account(subject);const invoice=await this.ports.store.invoice(accountId,invoiceId);
    let proof:Verification;
    if(invoice.network==='ton-mainnet')proof=await verifyTon(invoice,transactionId,this.ports.ton);
    else if(invoice.network==='bsc-mainnet') {
      if(!this.ports.verifyBsc)throw new BillingError('network_not_enabled',503);
      proof=await this.ports.verifyBsc(invoice,transactionId);
    } else proof=await this.ports.verifyTron(invoice,transactionId);
    if(proof.status!=='verified')return {verification:proof,applied:false};
    const result=await this.ports.store.applyTransfer(accountId,invoiceId,proof.transfer);
    return {verification:{status:'verified' as const},...result};
  }
}
