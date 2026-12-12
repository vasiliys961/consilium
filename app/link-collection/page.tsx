'use client';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {REFERENCE_SOURCES,validReference,referenceEventId,type Reference,type ReferenceSource,type SearchReply} from '@/lib/reference-types';
import {readReferenceCollection,writeReferenceCollection} from '@/lib/reference-collection';
import {readCases,attachCaseReference} from '@/lib/casebook';
import {sourcePopulation,sourcePopulationMatches,type SourcePopulation} from '@/lib/source-population';
import {startCaseSourceLookup} from '@/lib/case-source-context';
import {referenceCaseFile} from '@/lib/case-reference';
import {GUIDELINE_HANDOFF_KEY,parseGuidelineTopicHandoff} from '@/lib/clinical-source-review';
import {CaseToolTarget} from '@/app/components/case-tool-target';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
export default function LinkCollectionPage(){
 const {t,language}=useWorkspaceLanguage();const [query,setQuery]=useState(''),[source,setSource]=useState<ReferenceSource|'all'>('all'),[results,setResults]=useState<Reference[]>([]),[failures,setFailures]=useState<string[]>([]),[searched,setSearched]=useState(false);
 const [collection,setCollection]=useState<Reference[]>([]),[ready,setReady]=useState(false),[filter,setFilter]=useState(''),[title,setTitle]=useState(''),[url,setUrl]=useState(''),[removed,setRemoved]=useState<Reference>();
 const [caseId,setCaseId]=useState(''),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');const active=useRef<AbortController>();const population=useRef<SourcePopulation>('unknown');const [contextual,setContextual]=useState(false);
 useEffect(()=>{const load=()=>{try{setCollection(readReferenceCollection());setReady(true);}catch{setReady(false);setNotice(t('Не удалось открыть подборку. Сохранённые данные не заменены.'));}};load();window.addEventListener('storage',load);return()=>{window.removeEventListener('storage',load);active.current?.abort();};},[t]);
 useEffect(()=>{

  const params=new URLSearchParams(window.location.search),id=params.get('case');if(!id)return;
  let mounted=true;
  void readCases(true).then(cases=>{
   const record=cases.find(item=>item.id===id&&!item.deletedAt&&item.status==='active');if(!mounted||!record)return;
   setCaseId(id);setContextual(true);population.current=sourcePopulation(record.context);
   let topic='';try{const handoff=parseGuidelineTopicHandoff(sessionStorage.getItem(GUIDELINE_HANDOFF_KEY));if(handoff?.caseId===id)topic=handoff.topic;}catch{}
   setSource('europepmc');
   startCaseSourceLookup(record,topic,{explicit:params.get('lookup')==='1',guidelines:window.location.pathname==='/guidelines'},setQuery,prepared=>void search(prepared,'europepmc'));
  }).catch(()=>setNotice(t('Не удалось открыть случаи. Проверьте хранилище.')));
  return()=>{mounted=false;};
 },[t]);
 async function search(searchQuery=query,searchSource=source){active.current?.abort();const request=new AbortController();active.current=request;setBusy(true);setNotice('');setResults([]);setFailures([]);setSearched(false);
  try{const response=await fetch('/api/reference-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:searchQuery,source:searchSource}),signal:request.signal});if(!response.ok)throw Error();const data=await response.json() as SearchReply;request.signal.throwIfAborted();setResults((data.results??[]).map(validReference).filter((x):x is Reference=>Boolean(x)).filter(item=>sourcePopulationMatches(item.title,population.current)));setFailures(data.failures??[]);setSearched(true);if(data.query!==searchQuery.trim())setNotice(t('Поисковая тема после удаления распознанных персональных данных:')+' '+data.query);
  }catch{if(!request.signal.aborted)setNotice(t('Поиск не выполнен. Повторите запрос.'));}finally{if(active.current===request){active.current=undefined;setBusy(false);}}}
 function saveReference(ref:Reference){try{const current=readReferenceCollection();if(current.length>=500)throw Error();setCollection(writeReferenceCollection([...current,ref]));setNotice(t('Ссылка сохранена в подборке.'));}catch{setNotice(t('Не удалось сохранить подборку.'));}}
 function remove(ref:Reference){try{setCollection(writeReferenceCollection(readReferenceCollection().filter(x=>x.id!==ref.id)));setRemoved(ref);}catch{setNotice(t('Не удалось сохранить подборку.'));}}
 async function toCase(ref:Reference){if(!caseId||saving)return;setSaving(true);try{
  const file=await referenceCaseFile(ref);
  await attachCaseReference(caseId,await referenceEventId(ref),[
   t(file?'Аннотация':'Только ссылка')+': '+ref.title,ref.year??'',ref.url,ref.doi?'DOI: '+ref.doi:'',
   t('Ссылка и библиографические данные не подтверждают клинические рекомендации без проверки содержания.'),
   ref.preprint?t('Препринт · не считать рецензированным клиническим доказательством.'):''
  ].filter(Boolean).join('\n'),file);
  if(!confirmCaseModuleSaved(caseId,'case-discussion'))window.location.assign('/workspace?case='+encodeURIComponent(caseId)+'#case-discussion');
 }catch(e){setNotice(t(e instanceof Error?e.message:'Не удалось сохранить результат.'));}finally{setSaving(false);}}
 function exportCollection(){const blob=new Blob([JSON.stringify(collection,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='doctor-opus-links.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function card(ref:Reference,saved=false){return <article className="reference-card" key={ref.id}><h3>{ref.title}</h3><p>{ref.source==='manual'?t('Моя ссылка'):ref.source} {ref.year?' · '+ref.year:''} {ref.preprint?' · '+t('Препринт'):''}</p>{ref.doi&&<p>DOI: {ref.doi}</p>}{ref.abstract&&<details><summary>{t('Аннотация')}</summary><p>{ref.abstract}</p></details>}<div className="tool-actions"><a href={ref.url} target="_blank" rel="noreferrer">{t('Открыть источник')} ↗</a>{ref.fullTextUrl&&<a href={ref.fullTextUrl} target="_blank" rel="noreferrer">{t('Полный текст в репозитории')} ↗</a>}{!saved&&<button type="button" disabled={!ready||saving} onClick={()=>saveReference(ref)}>{t('Сохранить ссылку')}</button>}<button type="button" disabled={!caseId||saving} onClick={()=>void toCase(ref)}>{t('Добавить в случай и вернуться')}</button>{saved&&<button type="button" disabled={saving} onClick={()=>remove(ref)}>{t('Убрать из подборки')}</button>}</div></article>;}
 return <main className="module-page clinical-tools" dir={language==='ar'?'rtl':'ltr'}><Link href="/workspace">← {t('Клинические случаи')}</Link><LanguageSwitcher/><h1>{t('Поиск источников и коллекция ссылок')}</h1>{contextual&&<p>{t('Найти по теме случая')}. <Link href={'/workspace?case='+encodeURIComponent(caseId)+'#case-discussion'}>{t('Вернуться к обсуждению')}</Link></p>}<p>{t('Поиск по публичным базам без ИИ. Введите тему, а не историю пациента. Для международных баз полезны английские ключевые слова.')}</p>
 <form onSubmit={e=>{e.preventDefault();void search();}} className="tool-actions"><label>{t('Тема поиска')}<input value={query} maxLength={300} minLength={2} required onChange={e=>{active.current?.abort();active.current=undefined;setBusy(false);setQuery(e.target.value);setResults([]);setSearched(false);setFailures([]);}}/></label><label>{t('База')}<select value={source} onChange={e=>{active.current?.abort();active.current=undefined;setBusy(false);setSource(e.target.value as ReferenceSource|'all');setResults([]);setSearched(false);setFailures([]);}}><option value="all">{t('Все базы')}</option>{REFERENCE_SOURCES.map(s=><option key={s} value={s}>{s==='pubmed'?'PubMed':s==='europepmc'?'Europe PMC':s==='arxiv'?'arXiv':'DOAJ'}</option>)}</select></label><button type="submit" disabled={busy||query.trim().length<2}>{t(busy?'Ищем…':'Найти источники')}</button>{busy&&<button type="button" onClick={()=>{active.current?.abort();active.current=undefined;setBusy(false);}}>{t('Остановить')}</button>}{query.trim()&&<a href={'https://duckduckgo.com/?q='+encodeURIComponent(query.trim())} target="_blank" rel="noreferrer">{t('Поиск во всём интернете')} ↗</a>}</form>
 <CaseToolTarget value={caseId} onChange={setCaseId} disabled={saving}/><p role="status" aria-live="polite">{t(notice)}</p>{failures.length>0&&<p role="alert">{t('Недоступны базы:')} {failures.join(', ')}. {t('Это не означает отсутствие публикаций.')}</p>}
 {searched&&<section><h2>{t('Найденные публикации')} · {results.length}</h2>{!results.length&&!failures.length&&<p>{t('Ничего не найдено. Уточните тему или язык поиска.')}</p>}{results.map(ref=>card(ref))}</section>}
 <section><h2>{t('Моя коллекция ссылок')} · {collection.length}</h2><p>{t('Подборка хранится в этом браузере. Сохранённая ссылка не означает, что полный текст прочитан или использован в разборе.')}</p><div className="tool-actions"><label>{t('Найти в подборке')}<input value={filter} onChange={e=>setFilter(e.target.value)}/></label><button type="button" disabled={!collection.length} onClick={exportCollection}>{t('Экспорт ссылок JSON')}</button></div>{removed&&<button type="button" disabled={!ready} onClick={()=>{saveReference(removed);setRemoved(undefined);}}>{t('Отменить удаление')}</button>}{collection.filter(ref=>(ref.title+' '+ref.url+' '+(ref.doi??'')).toLowerCase().includes(filter.toLowerCase())).map(ref=>card(ref,true))}</section>
 <details><summary>{t('Добавить свою ссылку')}</summary><form onSubmit={e=>{e.preventDefault();const ref=validReference({title,url,source:'manual'});if(!ref){setNotice(t('Укажите название и публичную HTTPS-ссылку.'));return;}saveReference(ref);}}><label>{t('Название')}<input required value={title} maxLength={600} onChange={e=>setTitle(e.target.value)}/></label><label>URL<input required type="url" value={url} maxLength={2048} onChange={e=>setUrl(e.target.value)}/></label><button disabled={!ready} type="submit">{t('Сохранить ссылку')}</button></form></details></main>;
}
