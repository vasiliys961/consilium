'use client';
import {useEffect,useRef,useState} from 'react';
import {AudioConsentScopes} from '../../../../packages/protocol/audio-consent.ts';
import {createProtocolBillingFetch} from '@/lib/concilium-billing-client';
import {nativeProtocolUi} from '@/lib/native-ui';
import {ambientUi} from '@/lib/i18n/ambient-ui';
import {getClientLocale} from '@/lib/i18n/client';
import type {Locale} from '@/lib/i18n/config';
// One explicit raw-audio consent per recorded encounter; every file is still
// hashed and separately HMAC-signed server-side. Never persist a consent scope.
const AUDIO_SESSION=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const AUDIO_SESSION_TTL_MS=60*60*1000;
type Entry={path:(string|number)[];text:string};
function entries(value:unknown,path:(string|number)[]=[]):Entry[]{if(typeof value==='string'&&!['model','provider','locale','language','templateId','mode','format','type'].includes(String(path.at(-1))))return [{path,text:value}];if(Array.isArray(value))return value.flatMap((v,i)=>entries(v,[...path,i]));if(value&&typeof value==='object')return Object.entries(value).flatMap(([k,v])=>entries(v,[...path,k]));return [];}
function label(path:(string|number)[],ru:boolean){const key=path.findLast(k=>typeof k==='string') as string;const labels:Record<string,[string,string]>={rawText:['Исходные сведения','Source notes'],text:['Текст','Text'],transcript:['Расшифровка речи','Transcript'],sourceText:['Исходные сведения','Source notes'],draft:['Черновик','Working draft'],protocol:['Протокол','Protocol'],physicianAdditions:['Дополнения врача','Physician additions'],customTemplate:['Шаблон врача','Physician template'],specialistName:['Специалист','Specialist'],universalPrompt:['Структура документа','Document structure'],ragExamples:['Фрагменты библиотеки','Reference excerpts']};return (labels[key]?.[ru?0:1]??(ru?'Дополнительный текст':'Additional text'))+(typeof path.at(-1)==='number'?' '+(Number(path.at(-1))+1):'');}
export default function ConciliumPrivacy({russian=false}:{russian?:boolean}){
 const [locale,setLocale]=useState<Locale>('en');const ui=(text:string)=>nativeProtocolUi(locale,text);
 useEffect(()=>{const update=()=>setLocale(getClientLocale());update();window.addEventListener('protocol-locale',update);return()=>window.removeEventListener('protocol-locale',update);},[]);
 const consentScopes=useRef(new AudioConsentScopes());const dialog=useRef<HTMLDialogElement>(null);const audioConsents=useRef(new Map<string,number>());const [pending,setPending]=useState<{payload:any;audio?:boolean;audioSession?:boolean;resolve:(v:any)=>void;reject:(e:Error)=>void}|null>(null),[consent,setConsent]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ru,setRu]=useState(russian);const latest=useRef<typeof pending>(null);
 useEffect(()=>{const original=window.fetch.bind(window);const billed=createProtocolBillingFetch(original);let activityAt=0;const activity=()=>{if(Date.now()-activityAt<2000)return;activityAt=Date.now();const params=new URLSearchParams(location.search),origin=params.get('conciliumOrigin');if(window.parent!==window&&origin&&['http://127.0.0.1:3107','http://localhost:3107'].includes(origin))window.parent.postMessage({type:'concilium.activity'},origin);};window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity);const language=()=>setRu(russian||document.documentElement.lang==='ru');window.addEventListener('protocol-locale',language);
  const revoke=(event:Event)=>{
   const session=(event as CustomEvent<{session?:string}>).detail?.session;
   if(typeof session==='string'){audioConsents.current.delete(session);consentScopes.current.revokeScope('recording:'+session);}
  };
  window.addEventListener('concilium.audio-session-revoke',revoke);
  const grant=(event:Event)=>{const ticket=(event as CustomEvent).detail?.ticket;if(typeof ticket==='string'&&AUDIO_SESSION.test(ticket))consentScopes.current.grant(ticket);};
  const withdraw=(event:Event)=>{const ticket=(event as CustomEvent).detail?.ticket;if(typeof ticket==='string'){consentScopes.current.clear();audioConsents.current.clear();if(latest.current?.audio){latest.current.reject(Object.assign(Error('Audio consent revoked'),{name:'PrivacyReviewCancelled'}));latest.current=null;setPending(null);}}};
  window.addEventListener('concilium.audio-consent-granted',grant);
  window.addEventListener('concilium.audio-consent-revoked',withdraw);

  window.fetch=async(input,init)=>{const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;const path=new URL(url,location.href).pathname;
   if(!/^\/api\/(?:protocol(?:\/|$)|drug-interactions|prescription\/normalize)/.test(path)||init?.method!=='POST'||typeof init.body!=='string'){
    if(path==='/api/transcribe'&&init?.method==='POST'&&init.body instanceof FormData){
     const file=init.body.get('file');if(!(file instanceof File))return original(input,init);
     const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());const descriptor={sha256:[...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join(''),bytes:file.size,type:file.type,...(init.body.has('model')?{model:String(init.body.get('model'))}:{})};
     const rawSession=init.body.get('conciliumAudioSession');
     const session=typeof rawSession==='string'&&AUDIO_SESSION.test(rawSession)?rawSession:'';
     const now=Date.now();
     for(const [scope,expiry] of audioConsents.current)if(expiry<=now)audioConsents.current.delete(scope);
     const scope=session?'recording:'+session:'file:'+descriptor.sha256;
     const ticket=String(init.body.get('conciliumAudioConsent')||'');
     if(session&&(audioConsents.current.get(session)||0)>now&&!consentScopes.current.allowed(scope))consentScopes.current.approve(scope,(audioConsents.current.get(session)||0)-AUDIO_SESSION_TTL_MS);
     const scopeValid=(!!session&&(audioConsents.current.get(session)||0)>now)||consentScopes.current.allowed(scope)||consentScopes.current.claim(ticket,scope);

     const approved=scopeValid?descriptor:await new Promise<any>((resolve,reject)=>{const value={payload:descriptor,audio:true,audioSession:!!session,resolve,reject};latest.current=value;setPending(value);setConsent(false);setError('');});
     if(!scopeValid)consentScopes.current.approve(scope);
     // Consent remains in memory only for this single recorded encounter.
     if(session&&!scopeValid)audioConsents.current.set(session,Date.now()+AUDIO_SESSION_TTL_MS);
     // Critical: even for an approved encounter, EACH FILE gets its own signed SHA-256 descriptor.
     const signed=await original('/api/concilium/privacy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({payload:approved,consent:true})});if(!signed.ok)throw Error('Audio approval failed.');const final=await signed.json();if(!consentScopes.current.allowed(scope))throw Object.assign(Error('Audio consent revoked'),{name:'PrivacyReviewCancelled'});return billed(input,{...init,headers:{...Object.fromEntries(new Headers(init.headers)),'x-concilium-privacy-audio':final.token}},path+JSON.stringify(descriptor)+String(init.body.get('language')||''));
    }
    return original(input,init);
   }
   if(latest.current)throw Error('Finish the open privacy review first.');
   const response=await original('/api/concilium/privacy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({payload:JSON.parse(init.body)})});if(!response.ok)throw Error('Privacy preparation failed.');const prepared=await response.json();
   const approved=await new Promise<any>((resolve,reject)=>{const value={payload:prepared.payload,resolve,reject};latest.current=value;setPending(value);setConsent(false);setError('');});
   const signed=await original('/api/concilium/privacy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({payload:approved,consent:true})});if(!signed.ok)throw Error('Privacy approval failed.');const final=await signed.json();return billed(input,{...init,headers:{...Object.fromEntries(new Headers(init.headers)), 'x-concilium-privacy':final.token},body:JSON.stringify(final.payload)},path+JSON.stringify(final.payload));
  };
  return()=>{window.fetch=original;window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);window.removeEventListener('protocol-locale',language);window.removeEventListener('concilium.audio-session-revoke',revoke);window.removeEventListener('concilium.audio-consent-granted',grant);window.removeEventListener('concilium.audio-consent-revoked',withdraw);consentScopes.current.clear();audioConsents.current.clear();latest.current?.reject(Error('Privacy review closed.'));latest.current=null;};
 },[russian]);
 useEffect(()=>{const d=dialog.current;if(pending&&d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[Boolean(pending)]);
 if(!pending)return null;
 function change(path:(string|number)[],text:string){const payload=structuredClone(pending!.payload);let target=payload;for(const key of path.slice(0,-1))target=target[key];target[path.at(-1)!]=text;const value={...pending!,payload};setPending(value);latest.current=value;setConsent(false);}
 function close(approved:boolean){const value=latest.current;if(!value)return;latest.current=null;setPending(null);if(approved)value.resolve(value.payload);else value.reject(Object.assign(Error(ru?'Отправка отменена врачом.':'Sending cancelled by the physician.'),{name:'PrivacyReviewCancelled'}));}
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();close(false);}} style={{margin:0,border:0,width:'100%',height:'100%',maxWidth:'none',maxHeight:'none',position:'fixed',inset:0,zIndex:10000,background:'#241d16ed',overflow:'auto',padding:20}}><section role="dialog" aria-modal="true" aria-label={ru?'Проверка персональных данных':ui('Review personal data')} style={{maxWidth:1050,margin:'auto',background:'#fbf7ef',color:'#382b1d',padding:24,fontSize:18,lineHeight:1.6,borderRadius:8}}><h1 style={{fontSize:27}}>{ru?'Проверка персональных данных':ui('Review personal data')}</h1><p>{pending.audio?(ru?(pending.audioSession?'Одно подтверждение для этой беседы: её записанные части будут отправлены без повторных окон. Каждый файл проверяется отдельно. ':'')+'Исходная аудиозапись будет передана внешнему сервису. До расшифровки удалить произнесённые персональные данные автоматически нельзя. Если запись содержит такие данные, отмените отправку и используйте подготовленный текст.':(pending.audioSession?ambientUi(locale,'audioSession')+' ':'')+ui('The original audio will be sent to an external transcription service. Spoken identifiers cannot be removed automatically before transcription. Cancel and use a prepared text transcript if the recording contains identifiers.')):ru?'Автоматическая очистка выполнена. Проверьте копию ниже и удалите оставшиеся данные. Модель ещё не вызвана; исходный текст в редакторе не изменён.':ui('Automatic masking is complete. Review the copy below and remove remaining identifiers. No model has been called; the original editor text is unchanged.')}</p>{!pending.audio&&entries(pending.payload).map(({path,text},i)=><label key={i} style={{display:'block',margin:'16px 0'}}>{ui(label(path,ru))}<textarea dir="auto" value={text} onChange={e=>change(path,e.target.value)} style={{display:'block',width:'100%',minHeight:100,padding:10,font:'inherit',border:'1px solid #ad9780',background:'#fff'}}/></label>)}<label style={{display:'block',background:'#f7e8cc',padding:14}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{' '}{pending.audio?(ru?'Отдельно разрешаю передачу исходной аудиозаписи внешнему сервису и понимаю, что её персональные данные до расшифровки не удалены.':ui('I explicitly consent to sending the original audio to the external service and understand that its identifiers have not been removed before transcription.')):ru?'Я проверил копию, при необходимости удалил дополнительные персональные данные и разрешаю отправить её внешней модели. Полная автоматическая очистка не гарантируется.':ui('I reviewed this copy, removed additional personal data where necessary and consent to sending it to the external model. Complete automatic de-identification is not guaranteed.')}</label>{error&&<p role="alert">{error}</p>}<div style={{display:'flex',gap:16,marginTop:20}}><button type="button" disabled={busy} onClick={()=>close(false)}>{ru?'Отменить':ui('Cancel')}</button><button type="button" disabled={!consent||busy} onClick={()=>close(true)}>{ru?'Подтвердить и отправить':ui('Confirm and send')}</button></div></section></dialog>;
}
