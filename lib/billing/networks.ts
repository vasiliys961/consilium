import type { Invoice, PaymentNetwork } from './types.ts';
import { formatAtoms } from './money.ts';

/** Binance-Peg USDT, chain 56. This is not a Tether-issued native token. */
export const BSC_USDT = '0x55d398326f99059ff775485246999027b3197955';
export const paymentScale = (network: PaymentNetwork) => network === 'bsc-mainnet' ? 18 : 6;
export const paymentNetworkName = (network: PaymentNetwork) => network === 'bsc-mainnet' ? 'BNB Smart Chain (BEP-20)' : network === 'ton-mainnet' ? 'TON' : 'TRON (TRC-20)';
export function formatPaymentAtoms(amount: string | bigint, network: PaymentNetwork) {
  return formatAtoms(BigInt(amount), paymentScale(network)).replace(/(\.\d{6})0+$/, '$1');
}
/** EIP-681 request; a supporting wallet must still ask its owner to confirm. */
export function bscPaymentUri(invoice: Pick<Invoice, 'network' | 'tokenContract' | 'recipient' | 'amountAtomic'>) {
  if (invoice.network !== 'bsc-mainnet' || invoice.tokenContract.toLowerCase() !== BSC_USDT || !/^0x[\da-f]{40}$/i.test(invoice.recipient) || !/^[1-9]\d{0,77}$/.test(invoice.amountAtomic)) throw new Error('invalid_bsc_request');
  return `ethereum:${BSC_USDT}@56/transfer?address=${invoice.recipient}&uint256=${invoice.amountAtomic}`;
}
