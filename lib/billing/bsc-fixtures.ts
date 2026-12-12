import type { Invoice } from './types.ts';
import { BSC_USDT, type BscEvidence } from './bsc.ts';

/** Synthetic evidence only; never a mainnet payment or a verification bypass. */
export const bscFixtureHash = `0x${'a'.repeat(64)}`;
export const bscFixtureBlock = `0x${'b'.repeat(64)}`;
export function bscFixtureInvoice(): Invoice {
  return { id:'fixture',accountId:'fictional',packageId:'pro',network:'bsc-mainnet',asset:'USDT',tokenContract:BSC_USDT,recipient:'0x60adf473c217311ea832a48ca5e3fe628bd77950',baseAmountAtomic:'50000000000000000000',amountAtomic:'50001234000000000000',unitsAtomic:'10000000',tariffVersion:'fixture',reference:'fixture',status:'pending',createdAt:'2026-12-03T10:00:00Z',expiresAt:'2026-12-03T10:30:00Z' };
}
export function bscEvidenceFixture(invoice: Invoice, hash=bscFixtureHash) {
  return {
    chainId:'0x38',
    receipt:{ transactionHash:hash,status:'0x1',blockNumber:'0x100',blockHash:bscFixtureBlock,logs:[{
      address:BSC_USDT,removed:false,transactionHash:hash,blockHash:bscFixtureBlock,blockNumber:'0x100',logIndex:'0x7',
      topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',`0x${'1'.repeat(64)}`,`0x${invoice.recipient.slice(2).toLowerCase().padStart(64,'0')}`],
      data:`0x${BigInt(invoice.amountAtomic).toString(16).padStart(64,'0')}`,
    }] },
    block:{number:'0x100',hash:bscFixtureBlock,timestamp:`0x${(BigInt(Date.parse(invoice.createdAt)/1000)+1n).toString(16)}`},
    finalized:{number:'0x102',hash:`0x${'c'.repeat(64)}`},
  } satisfies BscEvidence;
}
