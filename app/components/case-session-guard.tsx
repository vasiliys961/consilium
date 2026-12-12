'use client';
import {RESET_KEY} from '@/lib/workspace-clean';
import {useEffect,useRef,useState} from 'react';
import {usePathname} from 'next/navigation';
import {readVaultCaseById,flushVault} from '@/lib/local-vault';
import {readCases} from '@/lib/casebook';
import {clearCaseTransfers,isActiveCase,onCaseLifecycle,standaloneHref} from '@/lib/case-session';
import {useWorkspaceLanguage} from './workspace-language';
/** Discard only the inactive owner's in-memory module state, including in other tabs. */
export function useCaseSessionGuard(caseId:string|undefined,historyView=false){
 const owner=useRef(caseId);owner.current=caseId;
 useEffect(()=>{
  if(!caseId)return;let active=true,leaving=false;
  const detach=()=>{if(!active||owner.current!==caseId||leaving)return;leaving=true;clearCaseTransfers(sessionStorage,caseId);window.location.replace(standaloneHref(location.href));};
  const check=()=>void readVaultCaseById(caseId).then(value=>{if(!value||value.deletedAt||!historyView&&!isActiveCase(value))detach();}).catch(()=>{});
  const stop=onCaseLifecycle(value=>{if(value.id===caseId&&(value.deletedAt||!historyView&&!isActiveCase(value)))detach();});
  check();window.addEventListener('focus',check);window.addEventListener('pageshow',check);
  return()=>{active=false;stop();window.removeEventListener('focus',check);window.removeEventListener('pageshow',check);};
 },[caseId,historyView]);
}
export function CaseSessionControls(){
 useEffect(()=>{const reset=(event:StorageEvent)=>{if(event.key===RESET_KEY){clearCaseTransfers(sessionStorage);window.location.replace('/clean');}};window.addEventListener('storage',reset);return()=>window.removeEventListener('storage',reset);},[]);
 const {t}=useWorkspaceLanguage();const pathname=usePathname();const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const id=new URLSearchParams(location.search).get('case');if(!id)return;let active=true;
  void readVaultCaseById(id).then(value=>{if(active&&(!value||value.deletedAt||pathname!=='/workspace'&&!isActiveCase(value))){clearCaseTransfers(sessionStorage,id);window.location.replace(standaloneHref(location.href));}}).catch(()=>{});
  return()=>{active=false;};
 },[pathname]);
 useEffect(()=>{void readCases(true).then(values=>{for(const value of values)if(!isActiveCase(value))clearCaseTransfers(sessionStorage,value.id);}).catch(()=>{});},[pathname]);
 if(pathname.startsWith('/phone/')||pathname.startsWith('/privacy/'))return null;
 async function reset(){
  setBusy(true);setError('');
  try{await flushVault();clearCaseTransfers(sessionStorage);window.location.assign(pathname==='/workspace'?'/workspace':pathname==='/'?'/':standaloneHref(location.href));}
  catch{setBusy(false);setError('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.');}
 }
 return <div><button type="button" className="clean-session-button" disabled={busy} onClick={()=>void reset()}>{t('Начать чистую работу')}</button>{error&&<p role="alert">{t(error)}</p>}</div>;
}
