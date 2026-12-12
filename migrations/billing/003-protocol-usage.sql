-- Metadata only. Clinical inputs/results and audio never enter the Billing database.
CREATE TABLE IF NOT EXISTS opus_billing_operations (
  usage_id UUID PRIMARY KEY REFERENCES opus_billing_usage(id),
  account_id TEXT NOT NULL REFERENCES opus_billing_accounts(account_id),
  request_hash TEXT NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
  execution_state TEXT NOT NULL CHECK (execution_state IN ('running','captured','finished')),
  outcome TEXT CHECK (outcome IN ('settled','released','review')),
  started_count INTEGER NOT NULL DEFAULT 0 CHECK (started_count>=0),
  http_status INTEGER,
  cost_microusd BIGINT CHECK (cost_microusd>=0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS opus_billing_provider_receipts (
  usage_id UUID NOT NULL REFERENCES opus_billing_operations(usage_id),
  sequence INTEGER NOT NULL CHECK (sequence>0),
  provider TEXT NOT NULL CHECK (provider IN ('openrouter','assemblyai')),
  receipt_id TEXT,
  model TEXT NOT NULL,
  cost_usd_atoms NUMERIC(38,0) CHECK (cost_usd_atoms>=0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (usage_id,sequence)
);
CREATE UNIQUE INDEX IF NOT EXISTS opus_billing_provider_receipt_once
  ON opus_billing_provider_receipts(provider,receipt_id) WHERE receipt_id IS NOT NULL;
