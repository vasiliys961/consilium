'use client';
import Link from 'next/link';
import { LanguageSwitcher } from '@/app/components/language-switcher';
import { useWorkspaceLanguage } from '@/app/components/workspace-language';
import { billingNumber, billingPackageName, billingText, billingUsd } from '@/lib/billing/i18n';
import { PACKAGES } from '@/lib/billing/money';
import BillingCabinet from './billing-cabinet';
import styles from './billing.module.css';

export default function BillingScreen({enabled,signupAllowed,localTest}:{enabled:boolean;signupAllowed:boolean;localTest:boolean}) {
  const {language,ready}=useWorkspaceLanguage();
  if(!ready)return <main className={styles.page} aria-busy="true"><span role="status">…</span></main>;
  return <main className={styles.page} lang={language} dir={language==='ar'?'rtl':'ltr'}>
    <div className={styles.toolbar}><Link href="/">{billingText(language,'back')}</Link><LanguageSwitcher/></div>
    <header className={styles.header}><p>DOCTOR OPUS</p><h1>{billingText(language,'title')}</h1><p>{billingText(language,enabled?'activeIntro':'disabledIntro')}</p></header>
    <p>{billingText(language,'networksHelp')}</p>
    <div className={styles.networks}><bdi dir="ltr">USDT · TRON (TRC-20)</bdi><bdi dir="ltr">USDT · TON</bdi><bdi dir="ltr">USDT · BNB Smart Chain (BEP-20)</bdi></div>
    {enabled&&localTest&&<p className={styles.notice}>{billingText(language,'testNotice')}</p>}
    {enabled?<BillingCabinet signupAllowed={signupAllowed} language={language}/>:<>
      <p className={styles.notice}>{billingText(language,'disabledNotice')}</p>
      <div className={styles.packages}>{PACKAGES.map(pack=><article key={pack.id}>
        <h2>{billingPackageName(language,pack.id)}</h2><strong>{billingUsd(language,pack.priceUsd)}</strong>
        <p>{billingText(language,'unitsCount',{units:billingNumber(language,pack.units)})}</p>
      </article>)}</div>
    </>}
  </main>;
}
