import assert from 'node:assert/strict';
import test from 'node:test';
import { decimalAtoms, formatAtoms, PACKAGES, UNIT_SCALE, unitsForActualUsd } from './money.ts';

test('approved packages use the same x5 retail price, without a second markup on debits',()=>{
  assert.equal(unitsForActualUsd('1.000000'),decimalAtoms('100',UNIT_SCALE));
  assert.equal(unitsForActualUsd('0.04'),decimalAtoms('4',UNIT_SCALE));
  assert.equal(unitsForActualUsd('0.000001'),1n);
  assert.deepEqual(PACKAGES.map(p=>[p.priceUsd,p.units]),[['5.00','100.0000'],['20.00','400.0000'],['50.00','1000.0000']]);
  for(const pack of PACKAGES)assert.equal(decimalAtoms(pack.priceUsd,6),decimalAtoms(pack.units,4)*5n);
});
test('money parser refuses floats, scientific notation, negative amounts and silent rounding',()=>{
  for(const value of ['1e6','-1','NaN','0.0000001','1.0000000','01.1',' 1','1.'])assert.throws(()=>decimalAtoms(value,6));
  assert.equal(formatAtoms(4n,4),'0.0004');assert.equal(formatAtoms(-1n,4),'-0.0001');
  assert.equal(decimalAtoms('999999999.123456',6),999999999123456n);
});
