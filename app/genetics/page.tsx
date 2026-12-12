'use client';
import {LocalizedFileInput} from '@/app/components/localized-file-input';
import {useCaseSessionGuard} from '@/app/components/case-session-guard';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import {GENETIC_TOPICS,GENETIC_FAQ} from '@/lib/genetic-topics';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {registerVaultFlush} from '@/lib/local-vault';
import {useEffect,useMemo,useRef,useState} from 'react';
import {GenomicReviewView} from '@/app/components/genomic-review';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {StudyReports} from '@/app/components/study-reports';
import {ClinicalReportView} from '@/app/components/clinical-report';
import {AnalysisProgress} from '@/app/components/analysis-progress';
import {CitationContent} from '@/app/components/citation-content';
import {prepareFile} from '@/lib/case-intake';
import {caseTitle,createCaseFromGenetics,persistGeneticsDraft,persistGeneticsResult,readCases,type ClinicalCase} from '@/lib/casebook';
import {geneticFilesInCase,geneticFilesKey,geneticsWorkspaceForCase,geneticsInputSignature,type GeneticsWorkspaceDraft,type GeneticsDiscussionTurn} from '@/lib/genetics-case-handoff';
import type {CaseFile,CaseResult} from '@/lib/conductor';
import {requestAnalysis,type AnalysisProgressEvent} from '@/lib/analysis-stream';
import {clinicalReportText} from '@/lib/clinical-report';
import {planCase} from '@/lib/case-plan';
import {downloadDocx} from '@/lib/download-docx';
import {studyReportsText} from '@/lib/study-report';
import {parseGenotypeTable} from '@/packages/genomics/genotype-table';
import {parseVcf} from '@/packages/genomics/variants';
import {variantClinicalContext,GENETIC_DOMAINS,type GeneticDomain} from '@/packages/genomics/clinical-context';
import styles from '@/app/workspace.module.css';
type Discussion=GeneticsDiscussionTurn;

export default function GeneticsPage(){
 const {t,language}=useWorkspaceLanguage();const router=useRouter();
 const [ready,setReady]=useState(false),[switching,setSwitching]=useState(false),[saving,setSaving]=useState(false);
 const [files,setFiles]=useState<CaseFile[]>([]),[cases,setCases]=useState<ClinicalCase[]>([]),[selected,setSelected]=useState('');
 useCaseSessionGuard(selected);
 const [context,setContext]=useState(''),[question,setQuestion]=useState(''),[focus,setFocus]=useState('');
 const [busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[notice,setNotice]=useState(''),[page,setPage]=useState(0);
 const [academic,setAcademic]=useState(true),[discussion,setDiscussion]=useState<Discussion[]>([]),[progress,setProgress]=useState<AnalysisProgressEvent[]>([]),[preview,setPreview]=useState('');
 const controller=useRef<AbortController>();
 const current=cases.find(item=>item.id===selected);
 const locked=busy||uploading||switching||saving;
 const standalone=useRef<GeneticsWorkspaceDraft>({files:[],context:'',question:'',focus:'',discussion:[]});
 function restore(draft:GeneticsWorkspaceDraft){setFiles(draft.files);setContext(draft.context);setQuestion(draft.question);setFocus(draft.focus);setDiscussion(draft.discussion);setPage(0);setProgress([]);setPreview('');setNotice('');}
 const pending=useRef({caseId:selected,draft:{files,context,question,focus,discussion}});pending.current={caseId:selected,draft:{files,context,question,focus,discussion}};
 const persisted=useRef('');
 const flush=async()=>{
  const snapshot=pending.current,signature=JSON.stringify(snapshot);if(signature===persisted.current)return;
  if(!snapshot.caseId){standalone.current=structuredClone(snapshot.draft);persisted.current=signature;return;}
  const updated=await persistGeneticsDraft(snapshot.caseId,snapshot.draft);persisted.current=signature;
  setCases(old=>old.map(value=>value.id===updated.id?updated:value));
 };
 const flushRef=useRef(flush);flushRef.current=flush;
 useEffect(()=>registerVaultFlush(()=>flushRef.current()),[]);
 useEffect(()=>{if(!ready||locked)return;const timer=setTimeout(()=>void flushRef.current().catch(()=>setNotice('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.')),300);return()=>clearTimeout(timer);},[files,context,question,focus,discussion,selected,ready,locked]);
 useEffect(()=>{
  void readCases().then(values=>{setCases(values);const params=new URLSearchParams(location.search);const id=params.get('case');const value=values.find(item=>item.id===id);if(value){
   const draft=geneticsWorkspaceForCase(value);
   setSelected(value.id);
   restore(draft);
   const key=params.get('material');
   if(key&&value.status==='active'){
    const material=geneticFilesInCase(value).find(item=>item.sha256===key);
    if(material){
     setFiles([material]);
     if(draft.files.length!==1||draft.files[0].sha256!==material.sha256)setFocus('');
    }else setNotice('Выбранный генетический файл больше не доступен в случае.');
   }
  }setReady(true);}).catch(()=>setNotice('Не удалось открыть список случаев.'));
  const guard=(event:BeforeUnloadEvent)=>{if((!pending.current.caseId&&(pending.current.draft.files.length||pending.current.draft.context||pending.current.draft.question||pending.current.draft.discussion.length))||JSON.stringify(pending.current)!==persisted.current){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',guard);
  return()=>{controller.current?.abort();window.removeEventListener('beforeunload',guard);void flushRef.current().catch(()=>{});};
 },[]);
 async function changeCase(next:string){
  if(locked)return;setSwitching(true);
  try{
   await flushRef.current();if(JSON.stringify(pending.current)!==persisted.current)throw Error('draft_changed');
   const values=await readCases(),value=values.find(item=>item.id===next);
   if(next&&!value)throw Error('case_missing');
   setCases(values);setSelected(next);restore(value?geneticsWorkspaceForCase(value):structuredClone(standalone.current));
   const url=new URL(location.href);if(next)url.searchParams.set('case',next);else url.searchParams.delete('case');history.replaceState(history.state,'',url.pathname+url.search);
  }catch{setNotice('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.');}
  finally{setSwitching(false);}
 }

 const file=files.find(item=>/\.vcf(?:\.gz)?$/i.test(item.name))??files[0];
 const extracted=useMemo(()=>file?.text?parseVcf(file.text,language==='ru'?'ru':'en'):null,[file,language]);
 const filesKey=geneticFilesKey(files);
 const linkedGeneticFiles=current?geneticFilesInCase(current):[];
 const review=(discussion.at(-1)?.filesKey===filesKey?discussion.at(-1)?.result.ledger.find(entry=>entry.genetics?.review)?.genetics?.review:null)??extracted;
 const genotypes=useMemo(()=>!review&&file?.text?parseGenotypeTable(file.text):null,[file,review]);
 const latest=discussion.at(-1)?.result;
 const domains=useMemo(()=>{
  const groups=new Map<GeneticDomain,Set<string>>();
  for(const variant of review?.variants??[]){if(!variant.gene)continue;for(const domain of variantClinicalContext(variant).domains){if(!groups.has(domain))groups.set(domain,new Set());groups.get(domain)!.add(variant.gene);}}
  return [...groups].map(([id,genes])=>({id,genes:[...genes]}));
 },[review]);
 async function upload(list:FileList|null){
  if(!list)return;setUploading(true);setNotice('');
  try{const added=await Promise.all(Array.from(list).map(prepareFile));setFiles(old=>[...old,...added].filter((item,i,all)=>all.findIndex(other=>other.sha256===item.sha256)===i));setPage(0);}catch{setNotice('Не удалось прочитать файл.');}finally{setUploading(false);}
 }
 function preparedFiles(){return files.map(item=>{
  const table=item.text&&!/\.vcf(?:\.gz)?$/i.test(item.name)?parseGenotypeTable(item.text):null;
  return table?{...item,name:'genotypes.txt',text:['Genotype test. These are observed calls; genome build and strand require the original laboratory metadata. Missing positions are not reference.','rsid,chromosome,position,genotype',...table.rows.map(row=>[row.rsid,row.chromosome,row.position,row.genotype].join(','))].join('\n')}:item;
 });}
 async function analyze(){
  if(current?.status==='closed'){setNotice('Случай завершён. Верните его в работу или создайте новый.');return;}
  if(!ready||locked||controller.current||(!files.length&&!question.trim()))return;
  const request=new AbortController();controller.current=request;setBusy(true);setNotice('');setProgress([]);setPreview('');
  const asked=question.trim()||t('Клиническое значение вариантов');
  const focused=review?.variants.find(item=>item.id===focus);
  const previous=discussion.filter(turn=>turn.filesKey===filesKey).slice(-3).map(turn=>({question:turn.question,summary:turn.result.draft.summary,studyReports:turn.result.draft.studyReports,report:turn.result.draft.report}));
  const text=['Clinical genetics consultation for a physician. Interpret the actual test in the clinical context, explain variant-level significance, inheritance, laboratory risk descriptions, possible drug implications and practical next steps. Give a substantive expert discussion, not merely an extraction table or repeated generic warnings.',context?`Physician clinical context:\n${context}`:'',focused?`Physician selected variant (actual extracted data):\n${JSON.stringify(focused)}`:'',previous.length?`Prior discussion, unverified AI hypotheses; no new patient facts:\n${JSON.stringify(previous).slice(-36000)}`:'',`Latest physician question:\n${asked}`].filter(Boolean).join('\n\n');
  try{
   await flushRef.current();
   const result=await requestAnalysis({caseId:current?.id,text,files:preparedFiles(),locale:language,sourceLocale:language,task:/фармакоген|лекарств|назначен|pharmaco|drug|medication|farmacogen|药物|دواء|औषध/i.test(asked)?'management':planCase(asked,files).task==='management'?'management':'clinical',externalSearch:academic,retain:false},{signal:request.signal,onProgress:event=>setProgress(old=>[...old.slice(-20),event]),onPreview:setPreview});
   if(result.clinicalDraft!=='generated'){setNotice('Разбор не завершён. Материалы сохранены на странице; повторите запрос.');return;}
   setDiscussion(old=>[...old,{id:crypto.randomUUID(),at:new Date().toISOString(),caseId:current?.id,inputSignature:current?geneticsInputSignature(current,files):undefined,question:asked,clinicalContext:text,filesKey,result}].slice(-8));setQuestion('');
  }catch(error){if(!request.signal.aborted)setNotice('Не удалось завершить разбор. Сохраните материалы и повторите запрос.');}
  finally{controller.current=undefined;setBusy(false);setPreview('');}
 }
 async function save(create=false){
  if(locked||(!create&&!selected)||(!files.length&&!latest))return;setNotice('');setSaving(true);
  try{
   await flushRef.current();
   const updated=create?await createCaseFromGenetics(files,discussion.at(-1)):await persistGeneticsResult(selected,files,discussion.at(-1));
   setCases(old=>old.map(item=>item.id===updated.id?updated:item));
   if(!confirmCaseModuleSaved(updated.id))router.push('/workspace?case='+encodeURIComponent(updated.id));
  }catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить материал в случае.');}
  finally{setSaving(false);}
 }

 return <main onClickCapture={event=>{const link=(event.target as HTMLElement).closest('a');if(!link||event.defaultPrevented||link.target==='_blank')return;const url=new URL(link.href,location.href);if(url.origin!==location.origin)return;event.preventDefault();event.stopPropagation();if(locked)return;if(!selected&&(files.length||context||question||discussion.length)&&!window.confirm(t('Есть несохранённые изменения. Перейти без сохранения?')))return;void flushRef.current().then(()=>{if(JSON.stringify(pending.current)===persisted.current)router.push(url.pathname+url.search);else setNotice('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.');}).catch(()=>setNotice('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.'));}} className={`${styles.content} module-page genetic-dialogue`}>
  <Link href={selected?`/workspace?case=${encodeURIComponent(selected)}`:'/workspace'}>← {t('Клинические случаи')}</Link>
  <LanguageSwitcher disabled={locked||current?.status==='closed'}/><h1>{t('Генетика · разбор и консультация')}</h1>
  <p>{t('Загрузите тест, добавьте клинический вопрос и получите оценку значения вариантов. Затем уточняйте выводы в диалоге с генетическим консультантом.')}</p>
  <section className={styles.panel}>
   <label>{t('Сохранение результата')}<select disabled={locked} value={selected} onChange={event=>void changeCase(event.target.value)}><option value="">{t('Работать отдельно')}</option>{cases.map(item=><option key={item.id} value={item.id}>{caseTitle(item,item.id.slice(0,8))}</option>)}</select></label>
   <p className="module-hint">{t('Для разбора используются генетические материалы и контекст, указанный ниже.')}</p>
   {!selected&&<button type="button" disabled={locked||(!files.length&&!latest)} onClick={()=>void save(true)}>{t('Создать случай из генетических материалов')}</button>}
   <h2>{t('1. Генетический тест и заключение лаборатории')}</h2>
   <label>{t('Добавить файлы')}<LocalizedFileInput type="file" multiple accept=".vcf,.vcf.gz,.txt,.csv,.pdf,.docx,.png,.jpg,.jpeg" disabled={locked||current?.status==='closed'} onChange={event=>{void upload(event.currentTarget.files);event.currentTarget.value='';}}/></label>
   <p className="module-hint">{t('VCF/VCF.GZ, таблицы генотипов, PDF/DOCX и фото лабораторного заключения. Описание лаборатории можно добавить вместе с исходными вариантами.')}</p>
   {linkedGeneticFiles.length>0&&<button type="button" disabled={locked||current?.status==='closed'} onClick={()=>{setFiles(old=>[...old,...linkedGeneticFiles].filter((item,index,all)=>all.findIndex(other=>other.sha256===item.sha256)===index));setNotice('Материалы VCF из выбранного случая доступны в генетической консультации. Новый анализ не запущен.');}}>{t('Использовать VCF из случая')} · {linkedGeneticFiles.length}</button>}
   {files.map(item=><div className={styles.fileRow} key={item.sha256}><strong>{item.name}</strong><button disabled={locked||current?.status==='closed'} onClick={()=>{setFiles(old=>old.filter(other=>other.sha256!==item.sha256));setFocus('');}}>{t('Удалить')}</button></div>)}
   {uploading&&<p role="status">{t('Извлекаем данные перед отправкой на разбор')}</p>}
   {review&&<><h3>{t('Клинические направления')}</h3><p>{t('Эти направления помогают выбрать вопрос. Связь гена с заболеванием ещё не означает, что найденный вариант его вызывает.')}</p><div className="genetic-actions">{domains.map(group=><button key={group.id} disabled={locked||current?.status==='closed'} onClick={()=>setQuestion(`${t(GENETIC_DOMAINS[group.id])}: ${group.genes.join(', ')}. ${t('Клиническое значение вариантов')}`)}>{t(GENETIC_DOMAINS[group.id])} · {group.genes.length}</button>)}</div>
    <label>{t('Вариант для подробного обсуждения')}<select value={focus} disabled={locked||current?.status==='closed'} onChange={event=>setFocus(event.target.value)}><option value="">{t('Общий разбор теста')}</option>{review.variants.map(variant=><option key={variant.id} value={variant.id}>{variant.gene??'—'} · {variant.id} · {variant.genotype??'—'}</option>)}</select></label>
    <details><summary>{t('Извлечённые данные теста')} · {review.records}</summary><GenomicReviewView key={file?.sha256+language} finding={{review}}/></details></>}
   {genotypes&&<details><summary>{t('Все извлечённые генотипы, включая референсные')} · {genotypes.count}</summary><table><thead><tr><th>rsID</th><th>{t('Хромосома')}</th><th>{t('Позиция')}</th><th>{t('Генотип')}</th></tr></thead><tbody>{genotypes.rows.slice(page*20,page*20+20).map((item,index)=><tr key={item.rsid+index}><td>{item.rsid}</td><td>{item.chromosome}</td><td>{item.position}</td><td>{item.genotype||'—'}</td></tr>)}</tbody></table><button disabled={!page} onClick={()=>setPage(value=>value-1)}>{t('Назад')}</button> <button disabled={(page+1)*20>=genotypes.rows.length} onClick={()=>setPage(value=>value+1)}>{t('Далее')}</button></details>}
   <h2>{t('2. Клинический контекст и вопрос')}</h2>
   <label>{t('Жалобы, семейный анамнез и лекарства')}<textarea disabled={locked||current?.status==='closed'} rows={4} value={context} onChange={event=>setContext(event.target.value)} placeholder={t('Возраст, симптомы, семейные случаи заболеваний, цель теста, текущие препараты. Без ФИО и контактов.')}/></label>
   <h3>{t('Темы консультации')}</h3><div className="genetic-actions">{GENETIC_TOPICS.map(topic=><button key={topic.id} disabled={locked||current?.status==='closed'} onClick={()=>setQuestion(t(topic.question))}>{t(topic.title)}</button>)}</div><details><summary>{t('Частые вопросы генетику')}</summary><div className="genetic-actions">{GENETIC_FAQ.map(prompt=><button key={prompt} disabled={locked||current?.status==='closed'} onClick={()=>setQuestion(t(prompt))}>{t(prompt)}</button>)}</div></details>
   <label>{t('Вопрос генетическому консультанту')}<textarea disabled={locked||current?.status==='closed'} rows={3} value={question} onChange={event=>setQuestion(event.target.value)} placeholder={t('Что означает вариант, как он связан с клиникой и что меняет в ведении пациента?')}/></label>
   <label><input type="checkbox" checked={academic} disabled={locked||current?.status==='closed'} onChange={event=>setAcademic(event.target.checked)}/> {t('Разрешить поиск в публичных источниках, если он нужен для задачи')}</label>
   {latest&&discussion.at(-1)?.filesKey!==filesKey&&<p role="alert">{t('Генетические материалы после анализа изменились. Старое заключение не будет сохраняться как относящееся к новым файлам. Выполните новый разбор.')}</p>}
   <div className="genetic-actions"><button disabled={!ready||locked||current?.status==='closed'||(!files.length&&!question.trim())} onClick={()=>void analyze()}>{t(busy?'Выполняется разбор…':discussion.length?'Продолжить обсуждение':'Разобрать генетический тест')}</button>{busy&&<button onClick={()=>controller.current?.abort()}>{t('Остановить')}</button>}<button disabled={locked||current?.status==='closed'||!selected||(!files.length&&!latest)||Boolean(latest&&discussion.at(-1)?.filesKey!==filesKey)} onClick={()=>void save()}>{t(latest?'Сохранить разбор и материалы в случай':'Добавить материал в случай')}</button>{discussion.length>0&&<button disabled={locked||current?.status==='closed'} onClick={()=>{setDiscussion([]);setNotice('');}}>{t('Очистить обсуждение')}</button>}</div>
   {notice&&<p role="status">{t(notice)}</p>}{busy&&<AnalysisProgress events={progress} preview={preview}/>}
  </section>
  {discussion.map((turn,index)=><article key={index}>
   <h2>{t('Вопрос врача')} · {index+1}</h2><p>{turn.question}</p>
   <StudyReports reports={turn.result.draft.studyReports}/><h3>{t('Клиническое заключение')}</h3><p>{turn.result.draft.summary}</p>
   {turn.result.draft.report&&<ClinicalReportView report={turn.result.draft.report} citations={turn.result.citations}/>}
   {!!turn.result.citations.length&&<details><summary>{t('Источники для проверки')}</summary>{turn.result.citations.map((citation,i)=><section key={i}>{citation.url?.startsWith('https://')?<a href={citation.url} target="_blank" rel="noreferrer">{citation.title}</a>:citation.title}<CitationContent citation={citation}/></section>)}</details>}
   <div className="genetic-actions"><button onClick={()=>void downloadDocx(t('Клиническое генетическое заключение'),[turn.question,studyReportsText(turn.result.draft.studyReports??[],t('Заключение')),turn.result.draft.summary,turn.result.draft.report?clinicalReportText(turn.result.draft.report,t):''].join('\n\n'),language)}>{t('Бланк DOCX')}</button></div>
  </article>)}
 </main>;
}
