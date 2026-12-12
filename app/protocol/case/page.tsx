'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {localOrigin} from '@/lib/local-ports';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {preferredInterfaceLanguage} from '@/lib/interface-language';
import {WORKSPACE_LANGUAGES,type WorkspaceLanguage} from '@/lib/workspace-i18n';
import {readCases} from '@/lib/casebook';
import {nativeProtocolText} from '@/lib/protocol-bridge';
import {downloadDocx} from '@/lib/download-docx';
import {noteCopy} from '@/packages/protocol-extension/note-copy';
type Status={installed:boolean;running:boolean;origin:string};
/** The original editors now run independently: no case context, case picker, session bridge or save-to-case messages. */
export default function OriginalProtocolModule(){
 const {t,language,setLanguage}=useWorkspaceLanguage(),attempted=useRef(new Set<string>());
 const [locale,setLocale]=useState<WorkspaceLanguage>(),[status,setStatus]=useState<Record<'ru'|'en',Status>>(),[starting,setStarting]=useState(false),[notice,setNotice]=useState(''),[archived,setArchived]=useState(''),[session]=useState(()=>crypto.randomUUID()),[ambientRequested,setAmbientRequested]=useState(false);
 const edition=locale==='ru'?'ru':'en',active=status?.[edition],origin=active?.origin??localOrigin(edition==='ru'?'protocolRu':'protocolEn');
 useEffect(()=>{const params=new URLSearchParams(location.search),requested=WORKSPACE_LANGUAGES.find(item=>item.code===params.get('locale'))?.code??preferredInterfaceLanguage(localStorage.getItem('concilium-ui-language'),navigator.languages);setLocale(requested);setLanguage(requested);setAmbientRequested(params.get('ambient')==='1');
  const id=params.get('document'),owner=params.get('case');if(id&&owner)void readCases(true).then(rows=>{const document=rows.find(row=>row.id===owner)?.protocols?.find(doc=>doc.id===id);if(document)setArchived(nativeProtocolText(document));}).catch(()=>setNotice(t('Не удалось открыть документ.')));
 },[]);
 useEffect(()=>{let alive=true;const check=async()=>{try{const response=await fetch('/api/integrations',{cache:'no-store'});if(response.ok){const data=await response.json();if(alive)setStatus(data.protocol);}}catch{}};void check();const timer=setInterval(check,2500);return()=>{alive=false;clearInterval(timer);};},[]);
 async function start(){if(starting)return;setStarting(true);try{const response=await fetch('/api/integrations/protocol',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({edition})});if(!response.ok)throw Error('start');}catch{setStarting(false);setNotice(t('Не удалось запустить приложение протокола.'));}}
 useEffect(()=>{if(active?.running)setStarting(false);else if(locale&&active?.installed&&!attempted.current.has(edition)){attempted.current.add(edition);void start();}},[active?.running,active?.installed,edition,locale]);
 async function changeLanguage(next:WorkspaceLanguage){setLocale(next);setLanguage(next);const url=new URL(location.href);url.search=new URLSearchParams({locale:next,edition:next==='ru'?'ru':'en'}).toString();history.replaceState(history.state,'',url.pathname+url.search);}
 return <main className="module-page" style={{padding:20}}><header style={{display:'flex',gap:16,alignItems:'center',flexWrap:'wrap'}}><h1>{t('Протокол приёма · отдельное приложение')}</h1><LanguageSwitcher onChange={next=>void changeLanguage(next)}/><Link href={'/protocol/extended?locale='+(locale??language)}>{noteCopy(locale??language,'title')}</Link></header>
 {archived&&<details><summary>{noteCopy(locale??language,'archive')}</summary><pre style={{whiteSpace:'pre-wrap'}}>{archived}</pre><button onClick={()=>void downloadDocx(noteCopy(locale??language,'archive'),archived,locale??language)}>{t('Скачать документ')}</button></details>}
 {notice&&<p role="alert">{notice}</p>}{!active?.running&&<p>{starting?t('Запускаем исходное приложение…'):active?.installed?<button onClick={()=>void start()}>{t('Открыть приложение протокола')}</button>:t('Проверяем подключение')}</p>}
 {locale&&active?.running&&<><p><a href={origin+'/protocol?'+new URLSearchParams({protocolLocale:locale,conciliumSession:session})} target="_blank" rel="noreferrer">{t('Открыть отдельным окном ↗')}</a></p><iframe key={edition+':'+locale} title={t('Исходное приложение протокола')} src={origin+'/protocol?'+new URLSearchParams({protocolLocale:locale,conciliumSession:session,conciliumAmbient:ambientRequested?'1':'0'})} allow="microphone" style={{width:'100%',height:'90vh',minHeight:900,border:'1px solid #c9bba8',borderRadius:6}}/></>}
 </main>;
}
