/** Exact USD arithmetic for trusted provider usage; never infer cost from token counts. */
export const PROVIDER_USD_SCALE = 18;
export const MICRO_USD_FACTOR = 1_000_000_000_000n;
export function providerUsdAtoms(value: unknown): bigint | null {
  if ((typeof value !== 'string' && typeof value !== 'number') || (typeof value === 'number' && !Number.isFinite(value))) return null;
  const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(value));
  if (!match || String(value).length > 100) return null;
  const fraction = match[2] ?? '', exponent = Number(match[3] ?? 0);
  const scale = PROVIDER_USD_SCALE + exponent - fraction.length;
  if (!Number.isSafeInteger(exponent) || Math.abs(scale) > 40) return null;
  const digits = BigInt(match[1] + fraction);
  if (scale < 0 && digits % (10n ** BigInt(-scale)) !== 0n) return null;
  const atoms = scale < 0 ? digits / 10n ** BigInt(-scale) : digits * 10n ** BigInt(scale);
  return atoms <= 10n ** 30n ? atoms : null;
}
/** Round the aggregate once, upwards to microUSD. Maximum adjustment is < $0.000001. */
export function providerMicroUsd(atoms: bigint) { return (atoms + MICRO_USD_FACTOR - 1n) / MICRO_USD_FACTOR; }
export function microUsdString(atoms: bigint) { return `${atoms / 1_000_000n}.${(atoms % 1_000_000n).toString().padStart(6,'0')}`; }

export type ProtocolService = 'protocol.transcribe' | 'protocol.draft' | 'protocol.generate' | 'protocol.report' | 'protocol.final-note';
export interface ProviderReceipt {
  sequence: number;
  provider: 'openrouter' | 'assemblyai';
  receiptId: string | null;
  model: string;
  costAtoms: bigint | null;
}
