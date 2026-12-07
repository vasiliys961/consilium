'use client';
import {useEffect,useState} from 'react';
import {CASE_MODULE_SAVED,closeCaseModuleWindow} from '@/lib/case-module-window';
import {useWorkspaceLanguage} from './workspace-language';

export function CaseModuleConfirmation(){
 const {t}=useWorkspaceLanguage();
 const [caseId,setCaseId]=useState('');
 useEffect(()=>{
  const show=(event:Event)=>setCaseId((event as CustomEvent<string>).detail);
  window.addEventListener(CASE_MODULE_SAVED,show);
  return ()=>window.removeEventListener(CASE_MODULE_SAVED,show);
 },[]);
 if(!caseId)return null;
 return <section style={{position:'fixed',insetInlineEnd:16,bottom:16,zIndex:1000,maxWidth:'calc(100vw - 32px)',padding:16,borderRadius:8,border:'1px solid #94b6a6',background:'#f4fbf6',color:'#183c31',boxShadow:'0 4px 16px #0002'}}>
  <p role="status" style={{margin:'0 0 8px'}}><strong>{t('Результат добавлен в клинический случай.')}</strong></p>
  <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
   <button type="button" onClick={()=>closeCaseModuleWindow(caseId)}>{t('Закрыть окно и вернуться к случаю')}</button>
   <button type="button" onClick={()=>setCaseId('')}>{t('Остаться в модуле')}</button>
  </div>
 </section>;
}
