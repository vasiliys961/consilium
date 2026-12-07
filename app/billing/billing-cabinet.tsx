'use client';
import QRCode from 'qrcode';
import {protocolBillingCopy} from '@/lib/billing/protocol-copy';
import { paymentNetworkName } from '@/lib/billing/networks';
import type { PaymentNetwork } from '@/lib/billing/types';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { billingAuthClient } from '@/lib/billing/auth-client';
import type { customerInvoice } from '@/lib/billing/store';
import { PACKAGES, type PackageId } from '@/lib/billing/money';
import type { WorkspaceLanguage } from '@/lib/workspace-i18n';
import { billingDate, billingErrorKey, billingNumber, billingPackageName, billingStatusKey, billingText, billingUsd, type BillingKey } from '@/lib/billing/i18n';
import styles from './billing.module.css';

type Invoice=ReturnType<typeof customerInvoice>;
type State={operations?:Array<{id:string;service:string;state:string;reservedUnits:string;debitedUnits:string;createdAt:string}>;paymentsAvailable:boolean;networks:PaymentNetwork[];balanceUnits:string;reservedUnits:string;availableUnits:string;invoices:Invoice[];journal:Array<{id:string;kind:string;deltaUnits:string;balanceUnits:string;createdAt:string}>};
async function api(path:string,body?:unknown) {
  const response=await fetch(path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error??result.verification?.reason??'billing_unavailable');
  return result;
}

export default function BillingCabinet({signupAllowed,language}:{signupAllowed:boolean;language:WorkspaceLanguage}) {
  const {data:session,isPending:sessionPending}=billingAuthClient.useSession();
  const [signup,setSignup]=useState(false);
  const [state,setState]=useState<State|null>(null);
  const [busy,setBusy]=useState(false);
  // Message IDs follow language changes without a new API/model request.
  const [message,setMessage]=useState<BillingKey|''>('');
  const [packageId,setPackage]=useState<PackageId>('practice');
  const [selectedId,setSelected]=useState('');
  const [hash,setHash]=useState('');
  const [network,setNetwork]=useState<PaymentNetwork>('tron-mainnet');
  const [qr,setQr]=useState('');
  const attempt=useRef<{id:string;packageId:PackageId;network:PaymentNetwork}|null>(null);
  const selected=state?.invoices.find(invoice=>invoice.id===selectedId);
  const selectedIsTon=selected?.network==='ton-mainnet';
  const selectedIsBsc=selected?.network==='bsc-mainnet';
  const selectedAvailable=!!selected&&!!state?.networks?.includes(selected.network);
  const qrRequest=selectedAvailable&&selected?.status==='pending'?selected.paymentRequest:null;
  useEffect(()=>{
    let active=true;setQr('');
    if(qrRequest)void QRCode.toDataURL(qrRequest,{width:256,margin:4,errorCorrectionLevel:'M'}).then(value=>{if(active)setQr(value);}).catch(()=>{});
    return()=>{active=false;};
  },[qrRequest]);
  const accountId=session?.user.id;
  const t=(key:BillingKey,values?:Record<string,string|number>)=>billingText(language,key,values);
  const number=(value:string)=>billingNumber(language,value);
  const date=(value:string,withTime=true)=>billingDate(language,value,withTime);
  const load=useCallback(async()=>{const value=await api('/api/billing');if(value.enabled!==true)throw new Error('billing_disabled');setState(value as State);},[]);
  useEffect(()=>{
    let active=true;
    setState(null);setSelected('');setHash('');setMessage('');attempt.current=null;
    if(accountId)void api('/api/billing').then(value=>{if(value.enabled!==true)throw new Error('billing_disabled');if(active)setState(value as State);}).catch(()=>{if(active)setMessage('errUnavailable');});
    return()=>{active=false;};
  },[accountId]);

  const failure=(error:unknown)=>setMessage(billingErrorKey(error instanceof Error?error.message:undefined));
  async function authenticate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage('');
    const form=new FormData(event.currentTarget);
    const email=String(form.get('email')??'');const password=String(form.get('password')??'');
    try {
      const result=signup?await billingAuthClient.signUp.email({email,password,name:String(form.get('name')??'')}):await billingAuthClient.signIn.email({email,password});
      if(result.error)setMessage(signup?'errSignUp':'errSignInFailed');
    }catch(error){failure(error);}finally{setBusy(false);}
  }
  async function createInvoice() {
    setBusy(true);setMessage('');
    if(attempt.current?.packageId!==packageId || attempt.current?.network!==network)attempt.current={id:crypto.randomUUID(),packageId,network};
    try {
      const result=await api('/api/billing/invoices',{packageId,network,requestId:attempt.current!.id});
      setState(previous=>previous?{...previous,invoices:[result.invoice,...previous.invoices.filter(invoice=>invoice.id!==result.invoice.id)]}:previous);
      setSelected(result.invoice.id);setHash('');attempt.current=null;await load();
    }catch(error){failure(error);}finally{setBusy(false);}
  }
  async function verify(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(!selected)return;
    setBusy(true);setMessage('');
    try {
      const result=await api('/api/billing/verify',{invoiceId:selected.id,transactionId:hash.trim()});
      if(result.verification.status==='verified'){setMessage('msgConfirmed');await load();}
      else setMessage(result.verification.status==='review'?'msgReview':'msgPending');
    }catch(error){failure(error);}finally{setBusy(false);}
  }
  async function signOut(){setBusy(true);try{const result=await billingAuthClient.signOut();if(result.error)throw new Error('billing_unavailable');}catch(error){failure(error);}finally{setBusy(false);}}

  if(sessionPending)return <p role="status">{t('sessionLoading')}</p>;
  if(!session)return <section className={styles.panel}>
    <h2>{t(signup?'signUpTitle':'signInTitle')}</h2>
    <form className={styles.form} onSubmit={event=>void authenticate(event)}>
      {signup&&<label>{t('name')}<input name="name" autoComplete="name" required maxLength={100}/></label>}
      <label>{t('email')}<input name="email" type="email" dir="ltr" autoComplete="username" required maxLength={254}/></label>
      <label>{t('password')}<input name="password" type="password" autoComplete={signup?'new-password':'current-password'} minLength={signup?12:undefined} maxLength={128} required/></label>
      {signup&&<small>{t('passwordHint')}</small>}
      <button disabled={busy}>{t(busy?'wait':signup?'createAccount':'signIn')}</button>
    </form>
    {signupAllowed&&<button type="button" className={styles.secondary} disabled={busy} onClick={()=>{setSignup(!signup);setMessage('');}}>{t(signup?'existingAccount':'createAccount')}</button>}
    {message&&<p role="status">{t(message)}</p>}
  </section>;

  return <>
    <div className={styles.account}><bdi dir="ltr">{session.user.email}</bdi><button type="button" disabled={busy} className={styles.secondary} onClick={()=>void signOut()}>{t('signOut')}</button></div>
    {message&&<p className={styles.notice} role="status">{t(message)}</p>}
    {!state?<p role="status">{t('balanceLoading')} <button type="button" onClick={()=>void load().catch(failure)}>{t('retry')}</button></p>:<>
      <section className={styles.balance}><div><small>{t('available')}</small><strong>{number(state.availableUnits)}</strong></div><div>{t('balance')}: {number(state.balanceUnits)}<br/>{t('reserved')}: {number(state.reservedUnits)}</div></section>
      <h2>{t('topUpTitle')}</h2><p>{t('unitPrice',{price:billingUsd(language,'0.05')})}</p>
      <fieldset className={styles.packages}><legend>{t('choosePackage')}</legend>{PACKAGES.map(pack=><label key={pack.id} className={pack.id===packageId?styles.selected:''}>
        <input type="radio" name="package" value={pack.id} checked={packageId===pack.id} disabled={busy} onChange={()=>setPackage(pack.id)}/>
        <b>{billingPackageName(language,pack.id)}</b><strong>{billingUsd(language,pack.priceUsd)}</strong><span>{t('unitsCount',{units:number(pack.units)})}</span>
      </label>)}</fieldset>
      <fieldset className={styles.networkChoice}><legend>{t('chooseNetwork')}</legend>{(['tron-mainnet','bsc-mainnet'] as const).map(value=><label key={value}><input type="radio" name="network" value={value} checked={network===value} disabled={busy} onChange={()=>setNetwork(value)}/><bdi dir="ltr">USDT · {paymentNetworkName(value)}</bdi></label>)}</fieldset>
      <p>{t(network==='bsc-mainnet'?'bscInstructions':'tronInstructions')}</p>
      <button type="button" onClick={()=>void createInvoice()} disabled={busy||!state.networks?.includes(network)}>{t(busy?'wait':'createInvoice')} · <bdi dir="ltr">USDT · {paymentNetworkName(network)}</bdi></button>
      {!state.networks?.includes(network)&&<p>{t('notEnabled')}</p>}<p className={styles.muted}>{t('tonNext')}</p>

      {selected&&<section className={styles.panel} aria-labelledby="invoice-title">
        <h2 id="invoice-title">{t('invoiceTitle',{units:number(selected.units)})}</h2><p>{t(billingStatusKey(selected.status))}</p>
        <p>{t('invoiceId')}: <code dir="ltr">{selected.id}</code></p>
        <dl className={styles.details}>
          <dt>{t('network')}</dt><dd><bdi dir="ltr">USDT · {paymentNetworkName(selected.network)}</bdi></dd>
          <dt>{t('recipient')}</dt><dd><code className={styles.address} dir="ltr">{selected.recipient}</code></dd>
          {selectedIsBsc&&<><dt>{t('contract')}</dt><dd><code dir="ltr">{selected.tokenContract}</code></dd></>}
          <dt>{t('amountDue')}</dt><dd><strong><bdi dir="ltr">{selected.paymentAmount} USDT</bdi></strong></dd>
          <dt>{t('basePrice')}</dt><dd>{billingUsd(language,selected.priceUsd)}</dd>
          {selectedIsTon?<><dt>{t('reference')}</dt><dd><code dir="ltr">{selected.reference}</code></dd></>:<><dt>{t('referenceAdjustment')}</dt><dd><bdi dir="ltr">{selected.referenceAdjustment} USDT</bdi></dd></>}
          <dt>{t('creditedUnits')}</dt><dd>{number(selected.units)}</dd>
          <dt>{t('deadline')}</dt><dd>{date(selected.expiresAt)}</dd>
        </dl>
        <button type="button" className={styles.secondary} onClick={()=>void navigator.clipboard.writeText(selected.recipient).then(()=>setMessage('msgCopied')).catch(()=>setMessage('msgCopyManual'))}>{t('copyAddress')}</button>
        {selectedIsBsc&&<button type="button" className={styles.secondary} onClick={()=>void navigator.clipboard.writeText(selected.paymentAmount).then(()=>setMessage('msgCopied')).catch(()=>setMessage('msgCopyManual'))}>{t('copyAmount')}</button>}
        {qr&&<figure className={styles.qr}><img src={qr} width={256} height={256} alt={t('scanToPay')}/><figcaption>{t('bscQrHelp')}</figcaption></figure>}
        <p>{t(!selectedIsTon&&!selectedAvailable?'notEnabled':selectedIsTon?'tonPrecision':selectedIsBsc?'bscPrecision':'precisionNotice')}</p>
        {selected.status==='expired'&&<p>{t('expiredNotice')}</p>}
        {selected.status!=='paid'&&(selectedIsTon?<p>{t('tonNext')}</p>:selectedAvailable?<form className={styles.form} onSubmit={event=>void verify(event)}><label>{t('txHash')}<input value={hash} dir="ltr" onChange={event=>setHash(event.target.value)} placeholder={t(selectedIsBsc?'bscHashHint':'txHashHint')} autoComplete="off" required pattern={selectedIsBsc?'0x[a-fA-F0-9]{64}':'[a-fA-F0-9]{64}'} maxLength={selectedIsBsc?66:64}/></label><button disabled={busy}>{t(busy?'checking':'verify')}</button></form>:null)}
      </section>}
      <section className={styles.panel}><h2>{t('invoices')}</h2>{state.invoices.length===0?<p>{t('noInvoices')}</p>:<ul className={styles.history}>{state.invoices.map(invoice=><li key={invoice.id}><button className={styles.secondary} type="button" disabled={busy} onClick={()=>{setSelected(invoice.id);if(invoice.network!=='ton-mainnet')setNetwork(invoice.network);setHash('');setMessage('');}}>{date(invoice.createdAt,false)} · <bdi dir="ltr">{invoice.paymentAmount} USDT · {paymentNetworkName(invoice.network)}</bdi> · {t('unitsCount',{units:number(invoice.units)})} · {t(billingStatusKey(invoice.status))}</button></li>)}</ul>}</section>
      {!!state.operations?.length&&<section className={styles.panel}><h2>{protocolBillingCopy(language,'history')}</h2><ul className={styles.history}>{state.operations.map(operation=><li key={operation.id}>{date(operation.createdAt)} · {protocolBillingCopy(language,operation.service==='protocol.transcribe'?'audio':'writing')} · {protocolBillingCopy(language,operation.state==='settled'?'settled':operation.state==='released'?'released':'review',{units:number(operation.debitedUnits)})}</li>)}</ul></section>}
      <section className={styles.panel}><h2>{t('history')}</h2>{state.journal.length===0?<p>{t('noOperations')}</p>:<ul className={styles.history}>{state.journal.map(row=><li key={row.id}>{date(row.createdAt)} · {t(row.kind==='topup'?'topupKind':'usageKind')} · {t('unitsLabel')}: {number(row.deltaUnits)} · {t('balance')}: {number(row.balanceUnits)}</li>)}</ul>}</section>
    </>}
  </>;
}
