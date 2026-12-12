import { BillingError, type PaymentNetwork } from './types.ts';
import { tronHex, TRON_USDT } from './tron.ts';
import { bscAddress, BSC_USDT } from './bsc.ts';
import { TON_USDT, tonMainnetAddress } from './ton.ts';

export { TON_USDT } from './ton.ts';
// Public receiving addresses supplied by the owner (TRON/TON Dec 1; BSC Dec 3). No signing keys are needed.
export const CONFIRMED_WALLETS = {
  bsc: '0x60ADf473c217311eA832a48cA5e3Fe628Bd77950', // Owner screenshot, 2026-12-03; EIP-55 checked.
  tron: 'TMvGdELxrB8vgREjGPcwg8JDStMM7LT9Zs',
  ton: 'UQAJJILVUXiNGDM2JY4Qdz5DmPya9aP_vFOodbc8p_FWxxSl',
} as const;
export function billingEnabled(env = process.env) { return env.OPUS_BILLING_ENABLED === '1'; }
export function recipientConfig(network: PaymentNetwork, env = process.env) {
  if (!billingEnabled(env)) throw new BillingError('billing_disabled', 503);
  if (env.OPUS_PAYMENT_WALLETS_CONFIRMED !== '1') throw new BillingError('wallets_not_confirmed', 503);
  if (network==='ton-mainnet' && env.OPUS_TON_PAYMENTS_ENABLED!=='1') throw new BillingError('network_not_enabled',503);
  if (network==='bsc-mainnet' && env.OPUS_BSC_PAYMENTS_ENABLED!=='1') throw new BillingError('network_not_enabled',503);
  return paymentDestination(network,env);
}
/** Public destination configuration for module preparation. This does not enable payments. */
export function paymentDestination(network: PaymentNetwork, env = process.env) {
  if (network === 'tron-mainnet') {
    const recipient = env.OPUS_TRON_USDT_ADDRESS ?? CONFIRMED_WALLETS.tron;
    try { tronHex(recipient); } catch { throw new BillingError('invalid_wallet_config',503); }
    return { recipient, tokenContract: TRON_USDT };
  }
  if (network==='ton-mainnet') {
    try {return {recipient:tonMainnetAddress(env.OPUS_TON_USDT_ADDRESS??CONFIRMED_WALLETS.ton).toString({bounceable:false,urlSafe:true}),tokenContract:TON_USDT};}
    catch {throw new BillingError('invalid_wallet_config',503);}
  }
  if (network==='bsc-mainnet') {
    try {return {recipient:bscAddress(env.OPUS_BSC_USDT_ADDRESS??CONFIRMED_WALLETS.bsc),tokenContract:BSC_USDT};}
    catch {throw new BillingError('invalid_wallet_config',503);}
  }
  throw new BillingError('network_not_enabled', 503);
}
