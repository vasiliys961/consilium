export type PaymentNetwork = 'tron-mainnet' | 'ton-mainnet' | 'bsc-mainnet';
export type InvoiceStatus = 'pending' | 'paid' | 'expired' | 'review';
export interface Invoice {
  id: string;
  accountId: string;
  packageId: string;
  network: PaymentNetwork;
  asset: 'USDT';
  tokenContract: string;
  recipient: string;
  baseAmountAtomic: string;
  amountAtomic: string;
  unitsAtomic: string;
  tariffVersion: string;
  reference: string;
  status: InvoiceStatus;
  createdAt: string;
  expiresAt: string;
}
/** Internal proof from an allowlisted RPC adapter. Never accept this object from a browser. */
export interface VerifiedTransfer {
  network: PaymentNetwork;
  eventId: string;
  transactionId: string;
  tokenContract: string;
  recipient: string;
  amountAtomic: string;
  occurredAt: string;
  reference?: string;
}
export type Verification =
  | { status: 'verified'; transfer: VerifiedTransfer }
  | { status: 'pending' | 'review' | 'rejected'; reason: string };

export class BillingError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string,status=400) { super(code);this.code=code;this.status=status; }
}
