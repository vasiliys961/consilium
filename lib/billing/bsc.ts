import { keccak_256 } from '@noble/hashes/sha3.js';
import type { Invoice, Verification } from './types.ts';
import { BSC_USDT } from './networks.ts';

export { BSC_USDT } from './networks.ts';
export const BSC_RPC = 'https://bsc-dataseed.bnbchain.org';
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const hashLike = (value: unknown): value is string => typeof value === 'string' && /^0x[\da-f]{64}$/i.test(value);
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
function quantity(value: unknown): bigint | null {
  return typeof value === 'string' && /^0x(?:0|[1-9a-f][\da-f]{0,63})$/i.test(value) ? BigInt(value) : null;
}
export function bscAddress(value: string) {
  if (!/^0x[\da-f]{40}$/i.test(value) || /^0x0{40}$/i.test(value)) throw new Error('invalid_bsc_address');
  const body = value.slice(2), lower = body.toLowerCase();
  if (body !== lower && body !== body.toUpperCase()) {
    const hash = Buffer.from(keccak_256(new TextEncoder().encode(lower))).toString('hex');
    const checksum = [...lower].map((c, i) => parseInt(hash[i], 16) >= 8 ? c.toUpperCase() : c).join('');
    if (checksum !== body) throw new Error('invalid_bsc_checksum');
  }
  return `0x${lower}`;
}
export interface BscEvidence { chainId: unknown; receipt: unknown; block: unknown; finalized: unknown }

/** Trusted RPC evidence only, never receipt JSON submitted by the browser. Fail closed on missing finality. */
export function verifyBscEvidence(invoice: Invoice, hash: string, evidence: BscEvidence): Verification {
  const pending = (reason: string): Verification => ({ status: 'pending', reason });
  const rejected = (reason: string): Verification => ({ status: 'rejected', reason });
  if (!hashLike(hash)) return rejected('invalid_transaction');
  let recipient: string;
  try { recipient = bscAddress(invoice.recipient); } catch { return rejected('invalid_recipient'); }
  if (invoice.network !== 'bsc-mainnet' || invoice.tokenContract !== BSC_USDT || quantity(evidence.chainId) !== 56n) return rejected('wrong_network_or_token');
  const receipt = object(evidence.receipt), block = object(evidence.block), finalized = object(evidence.finalized);
  if (evidence.receipt === null) return pending('transaction_not_found');
  if (!hashLike(receipt.transactionHash) || receipt.transactionHash.toLowerCase() !== hash.toLowerCase()) return rejected('transaction_mismatch');
  if (receipt.status === '0x0') return rejected('execution_failed');
  const height = quantity(receipt.blockNumber), canonicalHeight = quantity(block.number), finalHeight = quantity(finalized.number);
  if (receipt.status !== '0x1' || height === null || !hashLike(receipt.blockHash)) return pending('incomplete_receipt');
  if (canonicalHeight !== height || !hashLike(block.hash) || block.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) return pending('noncanonical_block');
  if (finalHeight === null || finalHeight < height || !hashLike(finalized.hash)) return pending('not_finalized');
  const seconds = quantity(block.timestamp);
  if (seconds === null || seconds > 8_640_000_000_000n || !Array.isArray(receipt.logs)) return pending('incomplete_receipt');
  if (!/^[1-9]\d{0,77}$/.test(invoice.amountAtomic)) return rejected('invalid_amount');
  const seen = new Set<string>();
  let index: string | undefined;
  for (const raw of receipt.logs) {
    const log = object(raw);
    const position = quantity(log.logIndex);
    if (position === null || seen.has(position.toString())) return pending('invalid_log_index');
    seen.add(position.toString());
    if (typeof log.address !== 'string' || log.address.toLowerCase() !== BSC_USDT) continue;
    if (log.removed !== false || !hashLike(log.transactionHash) || log.transactionHash.toLowerCase() !== hash.toLowerCase() || !hashLike(log.blockHash) || log.blockHash.toLowerCase() !== block.hash.toLowerCase() || quantity(log.blockNumber) !== height) return pending('inconsistent_log');
    if (!Array.isArray(log.topics) || log.topics.length !== 3 || typeof log.topics[0] !== 'string' || log.topics[0].toLowerCase() !== TRANSFER || !hashLike(log.topics[1]) || typeof log.topics[2] !== 'string' || log.topics[2].toLowerCase() !== `0x${recipient.slice(2).padStart(64, '0')}` || !hashLike(log.data)) continue;
    if (BigInt(log.data) === BigInt(invoice.amountAtomic)) index ??= position.toString();
  }
  if (index === undefined) return rejected('transfer_mismatch');
  const time = Number(seconds) * 1000;
  if (!Number.isFinite(Date.parse(invoice.createdAt)) || !Number.isFinite(Date.parse(invoice.expiresAt)) || time < Date.parse(invoice.createdAt) || time > Date.parse(invoice.expiresAt)) return { status: 'review', reason: 'outside_invoice_window' };
  return { status: 'verified', transfer: {
    network: 'bsc-mainnet', eventId: `${hash.toLowerCase()}:${index}`, transactionId: hash.toLowerCase(),
    tokenContract: BSC_USDT, recipient: invoice.recipient, amountAtomic: invoice.amountAtomic, occurredAt: new Date(time).toISOString(),
  } };
}

export async function verifyBsc(invoice: Invoice, hash: string, fetcher: typeof fetch = fetch): Promise<Verification> {
  if (!hashLike(hash)) return { status: 'rejected', reason: 'invalid_transaction' };
  async function rpc(method: string, params: unknown[]) {
    const response = await fetcher(BSC_RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12_000), cache: 'no-store', redirect: 'error' });
    if (!response.ok) throw new Error('rpc_unavailable');
    const reader = response.body?.getReader();
    if (!reader) throw new Error('rpc_unavailable');
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        length += part.value.byteLength;
        if (length > 2 * 1024 * 1024) { await reader.cancel(); throw new Error('rpc_too_large'); }
        chunks.push(part.value);
      }
    } finally { reader.releaseLock(); }
    const value = object(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    if (value.jsonrpc !== '2.0' || value.id !== 1 || value.error || !Object.hasOwn(value, 'result')) throw new Error('rpc_unavailable');
    return value.result;
  }
  try {
    const chainId = await rpc('eth_chainId', []);
    if (quantity(chainId) !== 56n) return { status: 'rejected', reason: 'wrong_network_or_token' };
    const receipt = await rpc('eth_getTransactionReceipt', [hash.toLowerCase()]);
    const height = quantity(object(receipt).blockNumber);
    if (height === null) return verifyBscEvidence(invoice, hash, { chainId, receipt, block: null, finalized: null });
    const block = await rpc('eth_getBlockByNumber', [`0x${height.toString(16)}`, false]);
    const finalized = await rpc('eth_getBlockByNumber', ['finalized', false]);
    return verifyBscEvidence(invoice, hash, { chainId, receipt, block, finalized });
  } catch { return { status: 'pending', reason: 'rpc_unavailable' }; }
}
