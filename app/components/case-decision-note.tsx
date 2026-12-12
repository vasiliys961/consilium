'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {reviewBeforeSending} from '@/lib/privacy-client';
import {writeVaultDraftVersioned} from '@/lib/local-vault';
import {extensionDraftKey,extensionSource,type ExtensionState} from '@/packages/protocol-extension/catalog';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseDecisionNote({caseId,text,disabled,beforeOpen,onBusy}:{caseId:string;text:string;disabled:boolean;beforeOpen:()=>Promise<void>;onBusy:(busy:boolean)=>void}){
 const {language,t}=useWorkspaceLanguage(),router=useRouter(),[working,setWorking]=useState(false),[error,setError]=useState(''),active=useRef<AbortController>();
 useEffect(()=>()=>active.current?.abort(),[]);
 const c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 async function format(){
  if(disabled||working||!text.trim()||active.current)return;
  const request=new AbortController();active.current=request;setWorking(true);onBusy(true);setError('');
  try{
   await beforeOpen();const source=extensionSource({notes:text,transcript:''});
   const approved=await reviewBeforeSending({text:source,locale:language,externalSearch:false},'protocol-document',request.signal);
   const response=await fetch('/api/protocol/extended',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'letter',locale:language,source:approved.text,privacyReview:approved}),signal:request.signal});const result=await response.json();request.signal.throwIfAborted();
   if(!response.ok||!result.document?.sections?.length)throw Error('format');
   const document={...result.document,id:crypto.randomUUID()},draft:ExtensionState={version:1,kind:'letter',locale:language,notes:text,transcript:'',document,generatedFrom:source,usage:result.usage};
   await writeVaultDraftVersioned(extensionDraftKey('letter',language,caseId,document.id),draft,undefined);request.signal.throwIfAborted();
   router.push('/protocol/extended?'+new URLSearchParams({case:caseId,returnCase:caseId,locale:language,mode:'letter',document:document.id}));
  }catch(e){if(!request.signal.aborted)setError(c('formatError'));}
  finally{active.current=undefined;setWorking(false);onBusy(false);}
 }
 return <section><p>{c('decisionHint')}</p><button type="button" disabled={disabled||working||!text.trim()} onClick={()=>void format()}>{working?c('formatting'):c('formatDecision')}</button>{working&&<button type="button" onClick={()=>active.current?.abort()}>{t('Отмена')}</button>}{error&&<p role="alert">{error}</p>}</section>;
}
