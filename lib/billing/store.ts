import { paymentScale, formatPaymentAtoms, bscPaymentUri } from './networks.ts';
import { randomInt, randomUUID } from 'node:crypto';
import type { Pool, PoolClient, QueryResultRow } from 'pg';
import { decimalAtoms, formatAtoms, packageById, TARIFF_VERSION, UNIT_SCALE, USD_SCALE } from './money.ts';
import { BillingError, type Invoice, type PaymentNetwork, type VerifiedTransfer } from './types.ts';

const uuid = (value: string) => /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);
function fromRow(row: QueryResultRow): Invoice {
  return {
    id: row.id, accountId: row.account_id, packageId: row.package_id,
    network: row.network, asset: row.asset, recipient: row.recipient, tokenContract: row.token_contract,
    baseAmountAtomic: row.base_amount_atomic, amountAtomic: row.amount_atomic, unitsAtomic: row.units_atomic,
    tariffVersion: row.tariff_version, reference: row.reference, status: row.status,
    createdAt: new Date(row.created_at).toISOString(), expiresAt: new Date(row.expires_at).toISOString(),
  };
}
/** Safe customer DTO. Does not expose account IDs, internal receipts, cost or provider tokens. */
export function customerInvoice(invoice: Invoice, now = Date.now()) {
  return {
    id: invoice.id, packageId: invoice.packageId, network: invoice.network, asset: invoice.asset,
    recipient: invoice.recipient, tokenContract: invoice.tokenContract,
    priceUsd: formatPaymentAtoms(invoice.baseAmountAtomic, invoice.network),
    paymentAmount: formatPaymentAtoms(invoice.amountAtomic, invoice.network),
    referenceAdjustment: formatPaymentAtoms(BigInt(invoice.amountAtomic) - BigInt(invoice.baseAmountAtomic), invoice.network),
    units: formatAtoms(BigInt(invoice.unitsAtomic), UNIT_SCALE), tariffVersion: invoice.tariffVersion,
    reference: invoice.reference,
    paymentRequest: invoice.network==='bsc-mainnet'?bscPaymentUri(invoice):null,
    status: invoice.status === 'pending' && Date.parse(invoice.expiresAt) < now ? 'expired' : invoice.status,
    createdAt: invoice.createdAt, expiresAt: invoice.expiresAt,
  };
}

export class BillingStore {
  readonly pool: Pool;
  constructor(pool: Pool) { this.pool=pool; }

  private async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try { await client.query('BEGIN'); const value = await work(client); await client.query('COMMIT'); return value; }
    catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  private async account(client: PoolClient, accountId: string) {
    if (!accountId || accountId.length > 200) throw new BillingError('invalid_account');
    await client.query('INSERT INTO opus_billing_accounts(account_id) VALUES($1) ON CONFLICT DO NOTHING', [accountId]);
    return (await client.query('SELECT * FROM opus_billing_accounts WHERE account_id=$1 FOR UPDATE', [accountId])).rows[0];
  }

  async snapshot(accountId: string) {
    return this.transaction(async client => {
      const account = await this.account(client,accountId);
      const invoices = await client.query('SELECT * FROM opus_billing_invoices WHERE account_id=$1 ORDER BY created_at DESC LIMIT 50',[accountId]);
      const journal = await client.query('SELECT id,kind,delta_atomic,balance_after_atomic,created_at FROM opus_billing_journal WHERE account_id=$1 ORDER BY id DESC LIMIT 100',[accountId]);
      const hasOperations=(await client.query("SELECT to_regclass('opus_billing_operations') AS name")).rows[0].name;
      const operations=hasOperations ? (await client.query(`SELECT u.id,u.service,u.state,u.reserved_atomic,u.debited_atomic,u.created_at FROM opus_billing_usage u
        JOIN opus_billing_operations o ON o.usage_id=u.id WHERE u.account_id=$1 ORDER BY u.created_at DESC LIMIT 50`,[accountId])).rows : [];
      return {
        balanceUnits: formatAtoms(BigInt(account.balance_atomic),UNIT_SCALE),
        reservedUnits: formatAtoms(BigInt(account.reserved_atomic),UNIT_SCALE),
        availableUnits: formatAtoms(BigInt(account.balance_atomic)-BigInt(account.reserved_atomic),UNIT_SCALE),
        invoices: invoices.rows.map(row => customerInvoice(fromRow(row))),
        operations: operations.map(row=>({id:row.id,service:row.service,state:row.state,reservedUnits:['reserved','review'].includes(row.state)?formatAtoms(BigInt(row.reserved_atomic),UNIT_SCALE):'0.0000',debitedUnits:formatAtoms(BigInt(row.debited_atomic??'0'),UNIT_SCALE),createdAt:new Date(row.created_at).toISOString()})),
        journal: journal.rows.map(row => ({ id: row.id, kind: row.kind, deltaUnits: formatAtoms(BigInt(row.delta_atomic),UNIT_SCALE), balanceUnits: formatAtoms(BigInt(row.balance_after_atomic),UNIT_SCALE), createdAt: new Date(row.created_at).toISOString() })),
      };
    });
  }

  async createInvoice(input: { accountId: string; requestId: string; packageId: string; network: PaymentNetwork; recipient: string; tokenContract: string }): Promise<Invoice> {
    if (!uuid(input.requestId)) throw new BillingError('invalid_request_id');
    const pack = packageById(input.packageId);
    if (input.network !== 'tron-mainnet' && input.network !== 'ton-mainnet' && input.network !== 'bsc-mainnet') throw new BillingError('network_not_enabled',503);
    return this.transaction(async client => {
      await this.account(client,input.accountId);
      const prior = (await client.query('SELECT * FROM opus_billing_invoices WHERE account_id=$1 AND request_id=$2',[input.accountId,input.requestId])).rows[0];
      if (prior) {
        if (prior.package_id !== input.packageId || prior.network !== input.network) throw new BillingError('idempotency_conflict',409);
        return fromRow(prior);
      }
      const pending = (await client.query("SELECT count(*) FROM opus_billing_invoices WHERE account_id=$1 AND status='pending' AND expires_at>now()",[input.accountId])).rows[0];
      if (Number(pending.count) >= 3) throw new BillingError('too_many_open_invoices',429);
      const scale = paymentScale(input.network);
      const base = decimalAtoms(pack.priceUsd,scale);
      let amount=base;
      if(input.network==='tron-mainnet' || input.network==='bsc-mainnet') {
        // Serializes quote allocation across accounts and processes; the DB index is the final guard.
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[`opus-billing-${input.network}:${input.recipient.toLowerCase()}`]);
        const used = await client.query('SELECT amount_atomic FROM opus_billing_invoices WHERE network=$1 AND token_contract=$2 AND recipient=$3 AND base_amount_atomic=$4',[input.network,input.tokenContract,input.recipient,base.toString()]);
        const taken = new Set(used.rows.map(row => row.amount_atomic as string));
        const offset = randomInt(9999);
        let quote: bigint | undefined;
        for (let i=0;i<9999;i++) {
          const candidate = base + BigInt(1+(offset+i)%9999) * 10n ** BigInt(scale - USD_SCALE);
          if (!taken.has(candidate.toString())) { quote=candidate; break; }
        }
        if (quote === undefined) throw new BillingError('invoice_references_exhausted',503);
        amount=quote;
      }
      const id=randomUUID();
      // TON/BSC timestamps have second precision; TON binds by comment, BSC by unique amount.
      const createdAt=new Date(input.network!=='tron-mainnet'?Math.floor(Date.now()/1000)*1000:Date.now());
      const expiresAt=new Date(createdAt.getTime()+30*60_000);
      const result=await client.query(`INSERT INTO opus_billing_invoices
        (id,account_id,request_id,package_id,network,asset,token_contract,recipient,base_amount_atomic,amount_atomic,units_atomic,tariff_version,reference,created_at,expires_at)
        VALUES($1,$2,$3,$4,$5,'USDT',$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [id,input.accountId,input.requestId,pack.id,input.network,input.tokenContract,input.recipient,base.toString(),amount.toString(),decimalAtoms(pack.units,UNIT_SCALE).toString(),TARIFF_VERSION,`DO-${id}`,createdAt,expiresAt]);
      return fromRow(result.rows[0]);
    });
  }

  async invoice(accountId: string,id: string): Promise<Invoice> {
    if (!uuid(id)) throw new BillingError('invoice_not_found',404);
    const result=await this.pool.query('SELECT * FROM opus_billing_invoices WHERE id=$1 AND account_id=$2',[id,accountId]);
    if (!result.rows[0]) throw new BillingError('invoice_not_found',404);
    return fromRow(result.rows[0]);
  }

  /** Private server-only boundary: the caller must obtain proof using a trusted verifier. */
  async applyTransfer(accountId: string,invoiceId: string,proof: VerifiedTransfer) {
    try {
      return await this.transaction(async client => {
        const account=await this.account(client,accountId);
        const result=await client.query('SELECT * FROM opus_billing_invoices WHERE id=$1 AND account_id=$2 FOR UPDATE',[invoiceId,accountId]);
        if (!result.rows[0]) throw new BillingError('invoice_not_found',404);
        const invoice=fromRow(result.rows[0]);
        if (proof.network!==invoice.network || proof.tokenContract!==invoice.tokenContract || proof.recipient!==invoice.recipient || proof.amountAtomic!==invoice.amountAtomic || !proof.eventId || !proof.transactionId) throw new BillingError('transfer_mismatch',409);
        const at=Date.parse(proof.occurredAt);
        if (!Number.isFinite(at) || at<Date.parse(invoice.createdAt) || at>Date.parse(invoice.expiresAt)) throw new BillingError('outside_invoice_window',409);
        if (invoice.network==='ton-mainnet' && proof.reference!==invoice.reference) throw new BillingError('reference_mismatch',409);
        if (invoice.status==='paid') {
          const transfer=(await client.query('SELECT event_id FROM opus_billing_transfers WHERE invoice_id=$1',[invoiceId])).rows[0];
          if (transfer?.event_id!==proof.eventId) throw new BillingError('invoice_already_paid',409);
          return { applied:false, invoice:customerInvoice(invoice) };
        }
        if (invoice.status==='review') throw new BillingError('manual_review_required',409);
        await client.query(`INSERT INTO opus_billing_transfers(network,event_id,transaction_id,invoice_id,token_contract,recipient,amount_atomic,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[proof.network,proof.eventId,proof.transactionId,invoiceId,proof.tokenContract,proof.recipient,proof.amountAtomic,proof.occurredAt]);
        const after=BigInt(account.balance_atomic)+BigInt(invoice.unitsAtomic);
        await client.query('UPDATE opus_billing_accounts SET balance_atomic=$2 WHERE account_id=$1',[accountId,after.toString()]);
        await client.query("INSERT INTO opus_billing_journal(account_id,event_key,kind,delta_atomic,balance_after_atomic) VALUES($1,$2,'topup',$3,$4)",[accountId,`invoice:${invoiceId}`,invoice.unitsAtomic,after.toString()]);
        await client.query("UPDATE opus_billing_invoices SET status='paid',paid_at=now() WHERE id=$1",[invoiceId]);
        return { applied:true, invoice:customerInvoice({...invoice,status:'paid'}) };
      });
    } catch (error) {
      if ((error as {code?:string}).code==='23505') throw new BillingError('transfer_already_used',409);
      throw error;
    }
  }

  async limit(accountId: string,action: 'create'|'verify',maximum: number) {
    const result=await this.pool.query(`INSERT INTO opus_billing_limits(account_id,action,window_start,count)
      VALUES($1,$2,date_trunc('hour',now()),1)
      ON CONFLICT(account_id,action,window_start) DO UPDATE SET count=opus_billing_limits.count+1 RETURNING count`,[accountId,action]);
    if (result.rows[0].count>maximum) throw new BillingError('rate_limit',429);
  }

  async reserve(input: { accountId: string; requestId: string; service: string; maxUnits: string }) {
    if (!uuid(input.requestId) || !/^[a-z][a-z0-9._-]{1,63}$/.test(input.service)) throw new BillingError('invalid_usage');
    const amount=decimalAtoms(input.maxUnits,UNIT_SCALE);
    if (amount<=0n) throw new BillingError('invalid_reserve');
    return this.transaction(async client => {
      const account=await this.account(client,input.accountId);
      const prior=(await client.query('SELECT * FROM opus_billing_usage WHERE account_id=$1 AND request_id=$2',[input.accountId,input.requestId])).rows[0];
      if (prior) {
        if (prior.service!==input.service || prior.reserved_atomic!==amount.toString()) throw new BillingError('idempotency_conflict',409);
        return { id:prior.id as string,state:prior.state as string,created:false };
      }
      if (BigInt(account.balance_atomic)-BigInt(account.reserved_atomic)<amount) throw new BillingError('insufficient_units',402);
      const id=randomUUID();
      await client.query("INSERT INTO opus_billing_usage(id,account_id,request_id,service,tariff_version,state,reserved_atomic) VALUES($1,$2,$3,$4,$5,'reserved',$6)",[id,input.accountId,input.requestId,input.service,TARIFF_VERSION,amount.toString()]);
      await client.query('UPDATE opus_billing_accounts SET reserved_atomic=reserved_atomic+$2 WHERE account_id=$1',[input.accountId,amount.toString()]);
      return {id,state:'reserved',created:true};
    });
  }

  /** This receives actual provider cost only. Unknown cost stays reserved for reconciliation. */
  async settle(accountId: string,usageId: string,receipt: { id: string; actualUsd: string }) {
    if (!receipt.id || receipt.id.length>200) throw new BillingError('invalid_receipt');
    const cost=decimalAtoms(receipt.actualUsd,USD_SCALE);
    return this.transaction(async client => {
      const account=await this.account(client,accountId);
      const row=(await client.query('SELECT * FROM opus_billing_usage WHERE id=$1 AND account_id=$2 FOR UPDATE',[usageId,accountId])).rows[0];
      if (!row) throw new BillingError('usage_not_found',404);
      if (row.state==='settled') {
        if (row.receipt_id!==receipt.id || row.actual_cost_microusd!==cost.toString()) throw new BillingError('receipt_conflict',409);
        return { applied:false,state:'settled',debitedUnits:formatAtoms(BigInt(row.debited_atomic),UNIT_SCALE) };
      }
      if (!['reserved','review'].includes(row.state)) throw new BillingError('usage_not_reserved',409);
      if (row.receipt_id && (row.receipt_id!==receipt.id || row.actual_cost_microusd!==cost.toString())) throw new BillingError('receipt_conflict',409);
      if (cost>BigInt(row.reserved_atomic)) {
        // Never silently exceed the amount authorized by the doctor.
        await client.query("UPDATE opus_billing_usage SET state='review',actual_cost_microusd=$2,receipt_id=$3 WHERE id=$1",[usageId,cost.toString(),receipt.id]);
        return { applied:false,state:'review',debitedUnits:'0.0000' };
      }
      const after=BigInt(account.balance_atomic)-cost;
      await client.query('UPDATE opus_billing_accounts SET balance_atomic=$2,reserved_atomic=reserved_atomic-$3 WHERE account_id=$1',[accountId,after.toString(),row.reserved_atomic]);
      await client.query("UPDATE opus_billing_usage SET state='settled',debited_atomic=$2,actual_cost_microusd=$2,receipt_id=$3,settled_at=now() WHERE id=$1",[usageId,cost.toString(),receipt.id]);
      await client.query("INSERT INTO opus_billing_journal(account_id,event_key,kind,delta_atomic,balance_after_atomic) VALUES($1,$2,'usage',$3,$4)",[accountId,`usage:${usageId}`,(-cost).toString(),after.toString()]);
      return {applied:true,state:'settled',debitedUnits:formatAtoms(cost,UNIT_SCALE)};
    });
  }

  /** Only call when execution never reached a provider. Timeout is NOT proof of zero cost. */
  async releaseBeforeExecution(accountId: string,usageId: string) {
    return this.transaction(async client => {
      await this.account(client,accountId);
      const row=(await client.query('SELECT * FROM opus_billing_usage WHERE id=$1 AND account_id=$2 FOR UPDATE',[usageId,accountId])).rows[0];
      if (!row) throw new BillingError('usage_not_found',404);
      if (row.state==='released') return;
      if (row.state!=='reserved') throw new BillingError('usage_not_releasable',409);
      await client.query('UPDATE opus_billing_accounts SET reserved_atomic=reserved_atomic-$2 WHERE account_id=$1',[accountId,row.reserved_atomic]);
      await client.query("UPDATE opus_billing_usage SET state='released',settled_at=now() WHERE id=$1",[usageId]);
    });
  }
}
