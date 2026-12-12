import type { Pool } from 'pg';
import { BillingStore } from './store.ts';
import { BillingError } from './types.ts';
import { formatAtoms, UNIT_SCALE } from './money.ts';
import { providerMicroUsd, microUsdString, type ProtocolService, type ProviderReceipt } from './provider-cost.ts';

export class BillingOperations {
  private store: BillingStore;
  readonly pool:Pool;
  constructor(pool: Pool) { this.pool=pool;this.store=new BillingStore(pool); }
  async begin(input: {accountId:string;requestId:string;service:ProtocolService;maxUnits:string;fingerprint:string}) {
    const usage=await this.store.reserve(input);
    const created=await this.pool.query(`INSERT INTO opus_billing_operations(usage_id,account_id,request_hash,execution_state)
      VALUES($1,$2,$3,'running') ON CONFLICT DO NOTHING RETURNING usage_id`,[usage.id,input.accountId,input.fingerprint]);
    const operation=(await this.pool.query('SELECT * FROM opus_billing_operations WHERE usage_id=$1 AND account_id=$2',[usage.id,input.accountId])).rows[0];
    if(!operation || operation.request_hash!==input.fingerprint)throw new BillingError('idempotency_conflict',409);
    return {id:usage.id,owner:created.rowCount===1,state:operation.execution_state as string};
  }
  async started(id:string) {
    const result=await this.pool.query(`UPDATE opus_billing_operations SET started_count=started_count+1,updated_at=now()
      WHERE usage_id=$1 AND execution_state='running' AND started_count<20 RETURNING started_count`,[id]);
    if(!result.rows[0])throw new BillingError('operation_execution_closed',409);
    return result.rows[0].started_count as number;
  }
  async receipt(id:string,value:ProviderReceipt) {
    await this.pool.query(`INSERT INTO opus_billing_provider_receipts(usage_id,sequence,provider,receipt_id,model,cost_usd_atoms)
      VALUES($1,$2,$3,$4,$5,$6)`,[id,value.sequence,value.provider,value.receiptId,value.model,value.costAtoms?.toString()??null]);
  }
  async finish(accountId:string,id:string,httpStatus:number,persistenceFailed=false) {
    const client=await this.pool.connect();
    try {
      await client.query('BEGIN');
      const op=(await client.query('SELECT * FROM opus_billing_operations WHERE usage_id=$1 AND account_id=$2 FOR UPDATE',[id,accountId])).rows[0];
      if(!op)throw new BillingError('usage_not_found',404);
      if(op.execution_state==='running') {
        const values=(await client.query('SELECT cost_usd_atoms FROM opus_billing_provider_receipts WHERE usage_id=$1',[id])).rows;
        const unknown=persistenceFailed || values.length!==op.started_count || values.some(row=>row.cost_usd_atoms===null);
        const sum=values.reduce((total,row)=>total+BigInt(row.cost_usd_atoms??'0'),0n);
        const cost=unknown?null:providerMicroUsd(sum).toString();
        await client.query(`UPDATE opus_billing_operations SET execution_state='captured',http_status=$2,cost_microusd=$3,updated_at=now() WHERE usage_id=$1`,[id,httpStatus,cost]);
      }
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    return this.resume(accountId,id);
  }
  /** A retry can finish an already captured bill; it never repeats clinical inference. */
  async resume(accountId:string,id:string) {
    const op=(await this.pool.query('SELECT * FROM opus_billing_operations WHERE usage_id=$1 AND account_id=$2',[id,accountId])).rows[0];
    if(!op)throw new BillingError('usage_not_found',404);
    if(op.execution_state==='running')return this.view(accountId,id);
    if(op.execution_state!=='finished') {
      let outcome:string;
      if(op.cost_microusd===null) {
        await this.pool.query("UPDATE opus_billing_usage SET state='review' WHERE id=$1 AND account_id=$2 AND state='reserved'",[id,accountId]);
        outcome='review';
      } else if(op.started_count===0) {
        await this.store.releaseBeforeExecution(accountId,id);outcome='released';
      } else {
        const result=await this.store.settle(accountId,id,{id:`operation:${id}`,actualUsd:microUsdString(BigInt(op.cost_microusd))});
        outcome=result.state;
      }
      await this.pool.query("UPDATE opus_billing_operations SET execution_state='finished',outcome=$2,updated_at=now() WHERE usage_id=$1",[id,outcome]);
    }
    return this.view(accountId,id);
  }
  async view(accountId:string,id:string) {
    const row=(await this.pool.query(`SELECT u.state,u.service,u.reserved_atomic,u.debited_atomic,o.execution_state
      FROM opus_billing_usage u JOIN opus_billing_operations o ON o.usage_id=u.id WHERE u.id=$1 AND u.account_id=$2`,[id,accountId])).rows[0];
    if(!row)throw new BillingError('usage_not_found',404);
    return {operationId:id,service:row.service as ProtocolService,state:row.state as 'reserved'|'review'|'released'|'settled',debitedUnits:formatAtoms(BigInt(row.debited_atomic??'0'),UNIT_SCALE),reservedUnits:['reserved','review'].includes(row.state)?formatAtoms(BigInt(row.reserved_atomic),UNIT_SCALE):'0.0000'};
  }
}
