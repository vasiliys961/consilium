-- Explicit, transactional upgrade of the dedicated Billing DB only.
-- Binance-Peg USDT has 18 decimals; $20 and $50 overflow signed BIGINT.
-- Ledger units and actual provider costs retain their existing scales/types.
ALTER TABLE opus_billing_invoices ALTER COLUMN base_amount_atomic TYPE NUMERIC(78,0);
ALTER TABLE opus_billing_invoices ALTER COLUMN amount_atomic TYPE NUMERIC(78,0);
ALTER TABLE opus_billing_transfers ALTER COLUMN amount_atomic TYPE NUMERIC(78,0);
ALTER TABLE opus_billing_invoices DROP CONSTRAINT IF EXISTS opus_billing_invoices_network_check;
ALTER TABLE opus_billing_invoices ADD CONSTRAINT opus_billing_invoices_network_check
  CHECK (network IN ('tron-mainnet','ton-mainnet','bsc-mainnet'));
-- Preserve amount references forever, including expired invoices and address casing.
CREATE UNIQUE INDEX IF NOT EXISTS opus_billing_bsc_amount_ref
  ON opus_billing_invoices(network,lower(token_contract),lower(recipient),amount_atomic)
  WHERE network='bsc-mainnet';
