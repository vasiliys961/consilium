import { readFile } from 'node:fs/promises';
import { getMigrations } from 'better-auth/db/migration';
import { getBillingAuth } from '../lib/billing/auth.ts';
import { billingPool } from '../lib/billing/db.ts';

// Explicit command, never run automatically on application startup.
if (!process.argv.includes('--apply')) throw new Error('Use --apply with a dedicated OPUS_BILLING_DATABASE_URL');
const pool=billingPool();
try {
  const legacy=await pool.query("SELECT to_regclass('payments') AS payments,to_regclass('user_balances') AS balances");
  if (legacy.rows[0].payments || legacy.rows[0].balances) throw new Error('Legacy Opus database detected; migration refused. Use a separate Billing database.');
  const migrations=await getMigrations(getBillingAuth().options);
  await migrations.runMigrations();
  const sql=(await Promise.all(['001-ledger.sql','002-bsc.sql','003-protocol-usage.sql'].map(name=>readFile(new URL(`../migrations/billing/${name}`,import.meta.url),'utf8')))).join('\n');
  const client=await pool.connect();
  try {await client.query('BEGIN');await client.query(sql);await client.query('COMMIT');}
  catch(error){await client.query('ROLLBACK');throw error;}
  finally {client.release();}
  console.log('Billing schema applied to the configured dedicated database.');
} finally { await pool.end(); }
