-- Dedicated Billing database. No alterations to legacy Opus tables or local patient data.
CREATE TABLE IF NOT EXISTS opus_billing_accounts (
  account_id TEXT PRIMARY KEY,
  balance_atomic BIGINT NOT NULL DEFAULT 0 CHECK (balance_atomic >= 0),
  reserved_atomic BIGINT NOT NULL DEFAULT 0 CHECK (reserved_atomic >= 0 AND reserved_atomic <= balance_atomic),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS opus_billing_invoices (
  id UUID PRIMARY KEY, account_id TEXT NOT NULL REFERENCES opus_billing_accounts(account_id),
  request_id UUID NOT NULL, package_id TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network IN ('tron-mainnet','ton-mainnet')),
  asset TEXT NOT NULL CHECK (asset = 'USDT'), token_contract TEXT NOT NULL, recipient TEXT NOT NULL,
  base_amount_atomic BIGINT NOT NULL CHECK (base_amount_atomic > 0),
  amount_atomic BIGINT NOT NULL CHECK (amount_atomic > 0),
  units_atomic BIGINT NOT NULL CHECK (units_atomic > 0), tariff_version TEXT NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','review')),
  created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL, paid_at TIMESTAMPTZ,
  CHECK (expires_at > created_at), UNIQUE(account_id,request_id)
);
-- TRON amount is a private invoice reference. NEVER reuse it, including after expiry.
CREATE UNIQUE INDEX IF NOT EXISTS opus_billing_tron_amount_ref ON opus_billing_invoices(network,token_contract,recipient,amount_atomic) WHERE network='tron-mainnet';
CREATE INDEX IF NOT EXISTS opus_billing_invoice_owner ON opus_billing_invoices(account_id,created_at DESC);
CREATE TABLE IF NOT EXISTS opus_billing_transfers (
  network TEXT NOT NULL, event_id TEXT NOT NULL, transaction_id TEXT NOT NULL,
  invoice_id UUID NOT NULL UNIQUE REFERENCES opus_billing_invoices(id),
  token_contract TEXT NOT NULL, recipient TEXT NOT NULL, amount_atomic BIGINT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL, verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(network,event_id)
);
CREATE TABLE IF NOT EXISTS opus_billing_usage (
  id UUID PRIMARY KEY, account_id TEXT NOT NULL REFERENCES opus_billing_accounts(account_id),
  request_id UUID NOT NULL, service TEXT NOT NULL, tariff_version TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('reserved','settled','released','review')),
  reserved_atomic BIGINT NOT NULL CHECK (reserved_atomic > 0),
  debited_atomic BIGINT CHECK (debited_atomic >= 0),
  actual_cost_microusd BIGINT CHECK (actual_cost_microusd >= 0),
  receipt_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), settled_at TIMESTAMPTZ,
  UNIQUE(account_id,request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS opus_billing_receipt_once ON opus_billing_usage(receipt_id) WHERE receipt_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS opus_billing_journal (
  id BIGSERIAL PRIMARY KEY, account_id TEXT NOT NULL REFERENCES opus_billing_accounts(account_id),
  event_key TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK (kind IN ('topup','usage')),
  delta_atomic BIGINT NOT NULL, balance_after_atomic BIGINT NOT NULL CHECK (balance_after_atomic >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS opus_billing_limits (
  account_id TEXT NOT NULL, action TEXT NOT NULL, window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL CHECK (count > 0), PRIMARY KEY(account_id,action,window_start)
);
