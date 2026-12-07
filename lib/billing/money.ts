import { BillingError } from './types.ts';
/** Integer arithmetic at storage/API boundaries. Never pass a JS float to the ledger. */
export const USD_SCALE = 6;
export const UNIT_SCALE = 4;
export const UNIT_ATOMS = 10_000n;
export const TARIFF_VERSION = 'opus-payg-x5-2026-12-01';

export function decimalAtoms(value: string, scale: number): bigint {
  if (!Number.isInteger(scale) || scale < 0 || scale > 18 || !/^(0|[1-9]\d*)(\.\d+)?$/.test(value)) throw new Error('invalid_decimal');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > scale || value.length > 40) throw new Error('invalid_precision');
  return BigInt(whole) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, '0') || '0');
}

export function formatAtoms(value: bigint, scale: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
  return `${negative ? '-' : ''}${scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits}`;
}

/** $1 = 1,000,000 microUSD = 100 units. Thus one microUSD = one unit atom. */
export function unitsForActualUsd(usd: string): bigint { return decimalAtoms(usd, USD_SCALE); }

export const PACKAGES = [
  { id: 'start', name: 'Старт', priceUsd: '5.00', units: '100.0000' },
  { id: 'practice', name: 'Практика', priceUsd: '20.00', units: '400.0000' },
  { id: 'pro', name: 'Про', priceUsd: '50.00', units: '1000.0000' },
] as const;
export type PackageId = typeof PACKAGES[number]['id'];
export function packageById(id: string) {
  const pack = PACKAGES.find(value => value.id === id);
  if (!pack) throw new BillingError('invalid_package');
  return pack;
}
