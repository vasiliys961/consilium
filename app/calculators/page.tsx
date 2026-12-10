'use client';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {readVaultDraft,writeVaultDraft,registerVaultFlush} from '@/lib/local-vault';
import {CALCULATORS,calculateClinical,calculationNote,type Calculation} from '@/lib/clinical-calculators';
import {UPSTREAM_CALCULATOR_IDS} from '@/lib/calculators-integration';
import {saveCaseToolNote} from '@/lib/case-tool-note';
import {CaseToolTarget} from '@/app/components/case-tool-target';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
export default function CalculatorsPage(){
 const {t,language}=useWorkspaceLanguage();
 const [selected,setSelected]=useState('bmi'),[values,setValues]=useState<Record<string,string>>({}),[filter,setFilter]=useState(''),[category,setCategory]=useState('all');
 const [result,setResult]=useState<Calculation>(),[caseId,setCaseId]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[saved,setSaved]=useState('');
 const [externalText,setExternalText]=useState(''),[externalReviewed,setExternalReviewed]=useState(false),[externalId,setExternalId]=useState('');
 const drafts=useRef(new Map<string,{values:Record<string,string>;result?:Calculation;externalText:string;externalId:string}>());
 const [draftLoaded,setDraftLoaded]=useState(false);
 const draftKey=useRef('');
 const draftRef=useRef({selected,values,result,externalText,externalId,saved,caseId,alternates:[] as [string,{values:Record<string,string>;result?:Calculation;externalText:string;externalId:string}][]});
 draftRef.current={selected,values,result,externalText,externalId,saved,caseId,alternates:[...drafts.current]};
 useEffect(()=>{let active=true;draftKey.current='calculator:'+(new URLSearchParams(location.search).get('case')??'standalone');
  void readVaultDraft<typeof draftRef.current>(draftKey.current).then(d=>{if(!active)return;if(d&&CALCULATORS.some(c=>c.id===d.selected)){setSelected(d.selected);setValues(d.values);setResult(d.result);setExternalText(d.externalText);setExternalId(d.externalId);setSaved(d.saved);if(!new URLSearchParams(location.search).get('case'))setCaseId(d.caseId);drafts.current=new Map(d.alternates??[]);}setDraftLoaded(true);}).catch(()=>setNotice('Could not restore local draft / Не удалось восстановить черновик'));
  return()=>{active=false;};
 },[]);
 useEffect(()=>{if(draftLoaded)void writeVaultDraft(draftKey.current,draftRef.current).catch(()=>setNotice('Draft not saved / Черновик не сохранён'));},[draftLoaded,selected,values,result,externalText,externalId,saved,caseId]);
 useEffect(()=>registerVaultFlush(async()=>{if(draftLoaded)await writeVaultDraft(draftKey.current,draftRef.current);}),[draftLoaded]);
 const c=CALCULATORS.find(c=>c.id===selected)??CALCULATORS.find(c=>c.id==='bmi')!;
 const categories=[...new Set(CALCULATORS.map(c=>c.category))];
 const matching=CALCULATORS.filter(item=>(category==='all'||item.category===category)&&(item.name+' '+t(item.name)+' '+item.category+' '+t(item.category)).toLowerCase().includes(filter.toLowerCase()));
 function choose(id:string){drafts.current.set(selected,{values,result,externalText,externalId});const draft=drafts.current.get(id);setSelected(id);setValues(draft?.values??{});setResult(draft?.result);setExternalText(draft?.externalText??'');setExternalId(draft?.externalId??'');setExternalReviewed(false);setNotice('');setSaved('');document.getElementById('calculator-active')?.scrollIntoView({block:'start',behavior:'smooth'});}
 function edit(id:string,value:string){setValues(old=>({...old,[id]:value}));setResult(undefined);setNotice('');setSaved('');}
 function calculate(){try{setResult(calculateClinical(c.id,values));setSaved('');setNotice('');}catch(e){setResult(undefined);setNotice(e instanceof Error?t(e.message):t('Расчёт не выполнен. Проверьте ввод.'));}}
 async function save(){if(!result||result.calculatorId!==c.id||!caseId)return;setBusy(true);try{await saveCaseToolNote(caseId,'calculator-'+result.id,calculationNote(result,t));await writeVaultDraft(draftKey.current,{...draftRef.current,saved:caseId+':'+result.id});confirmCaseModuleSaved(caseId);setSaved(caseId+':'+result.id);setNotice(t('Расчёт сохранён в случае.'));}catch(e){setNotice(t(e instanceof Error?e.message:'Не удалось сохранить результат.'));}finally{setBusy(false);}}
 async function saveExternal(){if(!caseId||!externalReviewed||!externalText.trim())return;setBusy(true);try{await saveCaseToolNote(caseId,'calculator-external-'+externalId,[t('Внешний расчёт, перенесённый врачом; автоматически не проверен:'),c.name,externalText.trim(),t('Источник:')+' '+c.source,new Date().toISOString()].join('\n'));await writeVaultDraft(draftKey.current,{...draftRef.current,saved:caseId+':'+externalId});confirmCaseModuleSaved(caseId);setSaved(caseId+':'+externalId);setNotice(t('Расчёт сохранён в случае.'));}catch(e){setNotice(t(e instanceof Error?e.message:'Не удалось сохранить результат.'));}finally{setBusy(false);}}
 if(!draftLoaded)return <main className="module-page"><p role="status">{t(notice||'Проверяем локальное хранилище…')}</p></main>;
 return <main className="module-page clinical-tools" dir={language==='ar'?'rtl':'ltr'}><Link href="/workspace">← {t('Клинические случаи')}</Link><LanguageSwitcher/><h1>{t('Медицинские калькуляторы')}</h1>
 <p>{t('Материнский набор')}: <strong>{UPSTREAM_CALCULATOR_IDS.length}</strong> · {t('Дополнительные')}: {CALCULATORS.length-UPSTREAM_CALCULATOR_IDS.length} · {t('Всего в каталоге')}: <strong>{CALCULATORS.length}</strong></p>
 <p>{t('Локальные расчёты без ИИ и внешней передачи значений. Проверьте исходные данные и применимость выбранной формулы.')}</p>
 <CaseToolTarget value={caseId} onChange={setCaseId} disabled={busy}/>
 <div className="clinical-tools-grid"><aside>
  <label>{t('Найти калькулятор')}<input type="search" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
  <label>{t('Специальность')}<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">{t('Все специальности')}</option>{categories.map(group=><option key={group} value={group}>{t(group)} · {CALCULATORS.filter(item=>item.category===group).length}</option>)}</select></label>
  <p>{t('Найдено')}: {matching.length}</p>
  <nav className="calculator-nav" aria-label={t('Медицинские калькуляторы')}>{categories.filter(group=>matching.some(item=>item.category===group)).map(group=><section key={group}><h3>{t(group)}</h3>{matching.filter(item=>item.category===group).map(item=><button type="button" key={item.id} disabled={busy} aria-pressed={selected===item.id} onClick={()=>choose(item.id)}>{t(item.name)}{item.external?' ↗':''}</button>)}</section>)}</nav>
  <p><a href="https://www.mdcalc.com/" target="_blank" rel="noreferrer">{t('Полный внешний каталог MDCalc')} ↗</a></p>
 </aside>
 <section id="calculator-active"><h2>{t(c.name)}</h2><p>{t(c.note)}</p>
 {c.external?<section className="calculator-result"><p><a href={c.source} target="_blank" rel="noreferrer">{t('Открыть полную форму калькулятора')} ↗</a></p><p>{t('Данные пациента во внешний инструмент автоматически не передаются.')}</p><label>{t('Проверенный врачом результат внешнего инструмента')}<textarea rows={5} disabled={busy} value={externalText} onChange={e=>{setExternalText(e.target.value);setExternalReviewed(false);setExternalId(crypto.randomUUID());setSaved('');}}/></label><label><input type="checkbox" disabled={busy} checked={externalReviewed} onChange={e=>setExternalReviewed(e.target.checked)}/>{t('Я проверил исходные данные, модель и результат')}</label><button type="button" disabled={busy||!caseId||!externalReviewed||!externalText.trim()||saved===caseId+':'+externalId} onClick={()=>void saveExternal()}>{t('Сохранить расчёт в случай')}</button></section>:<>
 <div className="calculator-fields">{c.fields.map(f=><label key={c.id+f.id}>{t(f.label)}{f.unit?' · '+t(f.unit):''}{f.options?<select disabled={busy} value={values[f.id]??''} onChange={e=>edit(f.id,e.target.value)}><option value="">{t('Не указано')}</option>{f.options.map(o=><option key={o.value} value={o.value}>{t(o.label)}</option>)}</select>:<input disabled={busy} type={f.kind==='date'?'date':'text'} inputMode={f.kind==='date'?undefined:'decimal'} value={values[f.id]??''} onChange={e=>edit(f.id,e.target.value)} autoComplete="off"/>}</label>)}</div>
 <p><button type="button" disabled={busy} onClick={calculate}>{t('Рассчитать')}</button></p>
 {result&&result.calculatorId===c.id&&<section className="calculator-result" aria-label={t('Результат расчёта')}><h3>{t('Результат расчёта')}</h3><strong>{result.displayValue??result.value.toLocaleString(language,{maximumFractionDigits:2})} {t(result.unit)}</strong>{result.interpretation&&<p>{t(result.interpretation)}</p>}<p>{t('Версия формулы')}: {result.version}</p><button type="button" disabled={busy||!caseId||saved===caseId+':'+result.id} onClick={()=>void save()}>{t('Сохранить расчёт в случай')}</button></section>}
 </>}
 <details><summary>{t('Формула и источник')}</summary><p dir="ltr">{c.formula}</p><a href={c.source} target="_blank" rel="noreferrer">{t('Открыть источник')} ↗</a></details><p role="status" aria-live="polite">{t(notice)}</p></section></div></main>;
}
