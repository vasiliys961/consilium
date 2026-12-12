import assert from 'node:assert/strict';
import test from 'node:test';
import { BILLING_LANGUAGES,billingRows,billingText,billingPackageName,billingErrorKey,billingStatusKey,billingNumber,billingUsd,billingDate,billingNavigationLabels,type BillingKey } from './i18n.ts';
import { WORKSPACE_LANGUAGES,workspaceText } from '../workspace-i18n.ts';
import { PACKAGES } from './money.ts';

test('billing covers the workstation languages with complete local messages and the same placeholders',()=>{
  assert.deepEqual([...BILLING_LANGUAGES].sort(),WORKSPACE_LANGUAGES.map(item=>item.code).sort());
  const placeholders=(value:string)=>[...value.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort();
  for(const [key,row] of Object.entries(billingRows)) {
    assert.equal(row.length,BILLING_LANGUAGES.length,key);
    for(let i=0;i<row.length;i++) {
      assert.ok(row[i].trim(),`${key}:${BILLING_LANGUAGES[i]}`);
      assert.deepEqual(placeholders(row[i]),placeholders(row[0]),`${key}:${BILLING_LANGUAGES[i]}`);
      if(i!==0)assert.doesNotMatch(row[i],/\p{Script=Cyrillic}/u,`${key}:${BILLING_LANGUAGES[i]}`);
    }
  }
});

test('billing navigation uses the existing workstation language, without Russian fallback',()=>{
  for(const language of BILLING_LANGUAGES)assert.equal(workspaceText(language,'Тариф и оплата'),billingNavigationLabels[language]);
  assert.equal(billingText('en','title'),'Plans and payments');
  assert.equal(billingText('fr','title'),'Offres et paiement');
  assert.equal(billingText('zh-CN','title'),'套餐与支付');
});

test('an existing billing message changes language by its ID; raw server errors are never shown',()=>{
  const message=billingErrorKey('transfer_already_used');assert.equal(message,'errUsed');
  const english=billingText('en',message);const arabic=billingText('ar',message);
  assert.notEqual(english,arabic);assert.doesNotMatch(english,/transfer_already_used/);
  for(const code of ['pending','paid','expired','review']) {
    const key=billingStatusKey(code);
    for(const language of BILLING_LANGUAGES)assert.ok(billingText(language,key).trim());
  }
  assert.equal(billingErrorKey('SQL error with sensitive details'),'errGeneric');
  assert.equal(billingStatusKey('unknown'),'statusReview');
});

test('package price and unit count stay fixed across languages; dates and display numbers follow the locale',()=>{
  const before=JSON.stringify(PACKAGES);
  for(const language of BILLING_LANGUAGES) {
    for(const pack of PACKAGES) {
      assert.ok(billingPackageName(language,pack.id));
      const title=billingText(language,'invoiceTitle',{units:billingNumber(language,pack.units)});
      assert.doesNotMatch(title,/\{units\}/);
      assert.ok(billingUsd(language,pack.priceUsd).trim());
    }
    const date=billingDate(language,'2026-12-01T10:00:00Z');assert.ok(date.trim());assert.doesNotMatch(date,/Invalid/);
  }
  assert.equal(JSON.stringify(PACKAGES),before);
  assert.equal(billingUsd('en','5.00'),'$5.00');
  assert.match(billingUsd('fr','5.00'),/5,00/);
  assert.match(billingNumber('en','1234.5'),/1,234\.5/);
  assert.match(billingNumber('fr','1234.5'),/234,5/);
});

test('all dynamic billing templates are resolved in all languages, including errors and pending review',()=>{
  for(const language of BILLING_LANGUAGES) {
    for(const key of Object.keys(billingRows) as BillingKey[]) {
      const copy=billingText(language,key,{units:billingNumber(language,'100'),price:billingUsd(language,'0.05')});
      assert.doesNotMatch(copy,/\{\w+\}/);
    }
    for(const code of ['billing_unavailable','wallets_not_confirmed','invalid_transaction','outside_invoice_window','too_many_open_invoices','network_not_enabled'])assert.ok(billingText(language,billingErrorKey(code)));
  }
});
