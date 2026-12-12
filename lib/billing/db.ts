import { Pool } from 'pg';
import { BillingError } from './types.ts';
let pool: Pool | undefined;
export function billingPool() {
  const url = process.env.OPUS_BILLING_DATABASE_URL;
  if (!url) throw new BillingError('billing_not_configured', 503);
  // Dedicated URL only: never implicitly migrate the original Opus database.
  return pool ??= new Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 5000, idleTimeoutMillis: 15_000 });
}
