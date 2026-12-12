'use client';
import {useEffect,useRef,useState} from 'react';
import {isLocale,type Locale} from '@/lib/i18n/config';
import {nativeProtocolUi} from '@/lib/native-ui';
type State={reasoningDraft:string;finalNote:string;physicianAdditions:string;templateId:string;specialistName:string;customTemplate:string;universalPrompt:string};
type Link={session:string;origin:string};
const allowedConciliumOrigins=process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW==='1'?['http://127.0.0.1:3257','http://localhost:3257']:process.env.NEXT_PUBLIC_CONCILIUM_PREVIEW==='1'?['http://127.0.0.1:3207','http://localhost:3207']:['http://127.0.0.1:3107','http://localhost:3107'];
export default function GlobalCaseBridge({locale,rawText,transcript,state,diagnostic,busy,onImport,onRestore,onLocale}:{locale:Locale;rawText:string;transcript:string;state:State;diagnostic:boolean;busy:boolean;onImport:(text:string)=>void;onRestore:(state:State)=>void;onLocale:(locale:Locale)=>void}){
 const [contextReady,setContextReady]=useState(false);
 const ui=(text:string)=>nativeProtocolUi(locale,text);const [link,setLink]=useState<Link|null>(null),[incoming,setIncoming]=useState(''),[notice,setNotice]=useState('');const ids=useRef<Record<string,string>>({}),latest=useRef({rawText,state,busy,onImport,onRestore,onLocale});latest.current={rawText,state,busy,onImport,onRestore,onLocale};
 useEffect(()=>{const params=new URLSearchParams(location.search),session=params.get('conciliumSession')??'',origin=params.get('conciliumOrigin')??'';if(window.parent===window||!/^[-a-f0-9]{36}$/i.test(session)||!allowedConciliumOrigins.includes(origin))return;
  setLink({session,origin});const receive=(event:MessageEvent)=>{if(event.source!==window.parent||event.origin!==origin||event.data?.session!==session)return;
   if(event.data?.type==='concilium.protocol.locale'&&isLocale(event.data.locale)&&!latest.current.busy){latest.current.onLocale(event.data.locale);return;}
   if(event.data?.type!=='concilium.protocol.context'||typeof event.data.text!=='string'||event.data.text.length>100000)return;
   if(!latest.current.rawText.trim()&&!latest.current.busy){const restoredSource=typeof event.data.savedSource==='string'&&event.data.savedSource.length<=100000?event.data.savedSource:event.data.text;latest.current.onImport(restoredSource);if(restoredSource!==event.data.text)setIncoming(event.data.text);const saved=event.data.state;if(saved&&typeof saved==='object'&&['reasoningDraft','finalNote','physicianAdditions','templateId','specialistName','customTemplate','universalPrompt'].every(key=>typeof saved[key]==='string'&&saved[key].length<=100000)){const restored={...saved};if(typeof event.data.protocol==='string'&&event.data.protocol.length<=100000){if(event.data.format==='soap')restored.finalNote=event.data.protocol;else restored.reasoningDraft=event.data.protocol;}latest.current.onRestore(restored);setNotice('Saved Global work restored. Check its relevance before continuing.');}}
   else if(event.data.text!==latest.current.rawText)setIncoming(event.data.text);
   setContextReady(true);
  };
  const snapshot=(event:MessageEvent)=>{if(event.source!==window.parent||event.origin!==origin||event.data?.session!==session||event.data?.type!=='concilium.protocol.snapshot.request')return;window.parent.postMessage({type:'concilium.protocol.snapshot',session,source:latest.current.rawText,text:latest.current.state.reasoningDraft,state:latest.current.state},origin);};window.addEventListener('message',snapshot);
  window.addEventListener('message',receive);window.parent.postMessage({type:'concilium.protocol.ready',session},origin);return()=>{window.removeEventListener('message',receive);window.removeEventListener('message',snapshot);};
 },[]);
 useEffect(()=>{if(!state.reasoningDraft.trim())ids.current={};},[state.reasoningDraft]);
 useEffect(()=>{if(link)window.parent.postMessage({type:'concilium.protocol.state',session:link.session,busy},link.origin);},[busy,link]);
 useEffect(()=>{if(link)window.parent.postMessage({type:'concilium.protocol.locale.active',session:link.session,locale},link.origin);},[link,locale]);
 useEffect(()=>{if(link&&contextReady)window.parent.postMessage({type:'concilium.protocol.snapshot',session:link.session,source:rawText,text:state.reasoningDraft,state},link.origin);},[link,contextReady,rawText,state]);
 if(!link)return null;
 function transfer(format:'reasoning-draft'|'soap'|'diagnostic-report'){
  if(!link||busy)return;const text=format==='soap'?state.finalNote:state.reasoningDraft;if(!text.trim()||/^(Error|Ошибка):/i.test(text.trim()))return;
  if(text.length>100000||rawText.length>100000||transcript.length>100000||Object.values(state).reduce((n,v)=>n+v.length,0)>200000){setNotice('The document exceeds the transfer limit. Shorten the source or note before saving.');return;}
  ids.current[format]??=crypto.randomUUID();window.parent.postMessage({type:'concilium.protocol.document',session:link.session,id:ids.current[format],locale,format,text,source:rawText,transcript,state},link.origin);setNotice('Sent to Concilium. Check the save confirmation above the application.');
 }
 return <section className="global-case-bridge border-b border-[#C9BBA8] bg-[#F5EDDF] px-5 py-4 text-[#5C4636] lg:pl-20"><div className="mx-auto max-w-[1240px] text-sm leading-relaxed"><strong>{ui('Global protocol · linked to the selected Concilium case')}</strong><p className="mt-1">{ui('The working draft and final SOAP note are separate documents. Review before saving. Unknown findings and consent must never be filled in as normal.')}</p><p className="mt-1">{ui('Generation and transcription use the configured external APIs. Review de-identification before sending; opening this page does not call a model.')}</p>{incoming&&<button disabled={busy} onClick={()=>{onImport([rawText,incoming].filter(Boolean).join('\n\n'));setIncoming('');}} className="mt-2 border border-[#9C4221] px-3 py-2">{ui('Append new case context to source notes')}</button>}<div className="mt-3 flex flex-wrap gap-3"><button disabled={busy||!state.reasoningDraft.trim()} onClick={()=>transfer(diagnostic?'diagnostic-report':'reasoning-draft')} className="border border-[#9C4221] px-4 py-2 disabled:opacity-40">{ui(diagnostic?'Save diagnostic report to case':'Save working draft to case')}</button>{!diagnostic&&<button disabled={busy||!state.finalNote.trim()} onClick={()=>transfer('soap')} className="bg-[#9C4221] px-4 py-2 text-[#FBF7F0] disabled:opacity-40">{ui('Save SOAP note to case')}</button>}</div>{notice&&<p role="status" className="mt-2">{ui(notice)}</p>}</div></section>;
}
