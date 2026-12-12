import { createHash } from 'node:crypto';
import type { Invoice, Verification } from './types.ts';

export const TRON_USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const TRANSFER_TOPIC = 'ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const sha = (data: Uint8Array) => createHash('sha256').update(data).digest();

export function tronHex(address: string): string {
  if (!/^[1-9A-HJ-NP-Za-km-z]{34}$/.test(address)) throw new Error('invalid_tron_address');
  let number = 0n;
  for (const char of address) number = number * 58n + BigInt(ALPHABET.indexOf(char));
  const bytes = Buffer.from(number.toString(16).padStart(50, '0'), 'hex');
  if (bytes.length !== 25 || bytes[0] !== 0x41 || !sha(sha(bytes.subarray(0,21))).subarray(0,4).equals(bytes.subarray(21))) throw new Error('invalid_tron_address');
  return bytes.subarray(1,21).toString('hex');
}

/** Called ONLY with the response of /walletsolidity/gettransactioninfobyid. */
export function verifySolidTronReceipt(invoice: Invoice, hash: string, value: unknown): Verification {
  const pending = (reason: string): Verification => ({ status: 'pending', reason });
  const rejected = (reason: string): Verification => ({ status: 'rejected', reason });
  if (!/^[a-fA-F0-9]{64}$/.test(hash)) return rejected('invalid_transaction');
  const receipt = value as { id?: string; blockNumber?: number; blockTimeStamp?: number; result?: string; receipt?: { result?: string }; log?: Array<{ address?: string; topics?: string[]; data?: string }> } | null;
  if (!receipt || !receipt.id) return pending('not_solidified');
  if (receipt.id.toLowerCase() !== hash.toLowerCase()) return rejected('transaction_mismatch');
  if (receipt.result === 'FAILED' || receipt.receipt?.result !== 'SUCCESS') return rejected('execution_failed');
  if (!Number.isSafeInteger(receipt.blockNumber) || receipt.blockNumber! <= 0 || !Number.isSafeInteger(receipt.blockTimeStamp)) return pending('incomplete_receipt');
  if (invoice.network !== 'tron-mainnet' || invoice.tokenContract !== TRON_USDT) return rejected('wrong_network_or_token');
  const token = tronHex(TRON_USDT);
  const recipient = tronHex(invoice.recipient);
  const logs = receipt.log ?? [];
  const index = logs.findIndex(log =>
    log.address?.toLowerCase().replace(/^41(?=[a-f0-9]{40}$)/, '') === token &&
    log.topics?.length === 3 && log.topics[0].toLowerCase() === TRANSFER_TOPIC &&
    /^[a-fA-F0-9]{64}$/.test(log.topics[1]) &&
    log.topics[2].toLowerCase() === recipient.padStart(64,'0') &&
    /^[a-fA-F0-9]{64}$/.test(log.data ?? '') && BigInt(`0x${log.data}`) === BigInt(invoice.amountAtomic));
  if (index < 0) return rejected('transfer_mismatch');
  const time = receipt.blockTimeStamp!;
  if (time < Date.parse(invoice.createdAt) || time > Date.parse(invoice.expiresAt)) return { status: 'review', reason: 'outside_invoice_window' };
  return { status: 'verified', transfer: {
    network: 'tron-mainnet', eventId: `${hash.toLowerCase()}:${index}`, transactionId: hash.toLowerCase(),
    tokenContract: TRON_USDT, recipient: invoice.recipient, amountAtomic: invoice.amountAtomic,
    occurredAt: new Date(time).toISOString(),
  }};
}

export async function verifyTron(invoice: Invoice, hash: string, apiKey?: string, fetcher: typeof fetch = fetch): Promise<Verification> {
  if (!/^[a-fA-F0-9]{64}$/.test(hash)) return { status: 'rejected', reason: 'invalid_transaction' };
  try {
    const response = await fetcher('https://api.trongrid.io/walletsolidity/gettransactioninfobyid', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(apiKey ? {'TRON-PRO-API-KEY': apiKey} : {}) },
      body: JSON.stringify({ value: hash.toLowerCase() }), signal: AbortSignal.timeout(12_000), cache: 'no-store',
    });
    if (!response.ok) return { status: 'pending', reason: 'rpc_unavailable' };
    return verifySolidTronReceipt(invoice, hash, await response.json());
  } catch { return { status: 'pending', reason: 'rpc_unavailable' }; }
}
