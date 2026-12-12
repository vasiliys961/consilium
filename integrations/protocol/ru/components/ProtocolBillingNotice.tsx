'use client';
import {useEffect,useState} from 'react';
import {protocolBillingCopy} from '../../../../lib/billing/protocol-copy.ts';
type State={enabled:boolean;unavailable?:boolean;signInRequired?:boolean;availableUnits?:string;audioMaxUnits?:string;textMaxUnits?:string;accountUrl?:string};
export default function ProtocolBillingNotice(){
 const [status,setStatus]=useState<State|null>(null),[locale,setLocale]=useState('en'),[last,setLast]=useState<{state:string;units:string}|null>(null);
 useEffect(()=>{
  let active=true;
  const refresh=()=>void fetch('/api/concilium/billing',{cache:'no-store'}).then(r=>r.json()).then(value=>{if(active)setStatus(value);}).catch(()=>{});
  const language=()=>setLocale(document.documentElement.lang||'en');language();refresh();
  const event=(raw:Event)=>{const bill=(raw as CustomEvent).detail;if(active&&['reserved','review','released','settled'].includes(bill?.state)){setLast({state:bill.state,units:String(bill.debitedUnits??'0')});refresh();}};
  window.addEventListener('opus.protocol.billing',event);window.addEventListener('protocol-locale',language);
  return()=>{active=false;window.removeEventListener('opus.protocol.billing',event);window.removeEventListener('protocol-locale',language);};
 },[]);
 if(!status?.enabled)return null;
 const t=(key:Parameters<typeof protocolBillingCopy>[1],values?:Record<string,string>)=>protocolBillingCopy(locale,key,values);
 const number=(value:string|undefined)=>new Intl.NumberFormat(locale,{maximumFractionDigits:4}).format(Number(value??'0'));
 let accountUrl:string|undefined;
 try{const parsed=new URL(status.accountUrl??'');if(['http:','https:'].includes(parsed.protocol))accountUrl=parsed.href;}catch{}
 return <aside aria-label={t('account')} className="mx-auto my-3 max-w-5xl rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-900">
  <p>{status.unavailable?t('unavailable'):status.signInRequired?t('signIn'):t('limits',{balance:number(status.availableUnits),audio:number(status.audioMaxUnits),text:number(status.textMaxUnits)})}</p>
  {last&&<p role="status">{last.state==='settled'?t('settled',{units:number(last.units)}):last.state==='released'?t('released'):t('review')}</p>}
  {accountUrl&&<a href={accountUrl} target="_blank" rel="noopener noreferrer" className="underline">{t('account')}</a>}
 </aside>;
}
