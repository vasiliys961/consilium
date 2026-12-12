'use client';
import {useRef,useState} from 'react';
import {DrugInteractionChecker} from './drug-interaction-checker';
import {DrugLabelPicker} from './drug-label-picker';
import {useWorkspaceLanguage} from './workspace-language';
import {caseMedicationCandidates,mergeConfirmedMedications,proposedTreatmentBlock} from '@/lib/case-medication-intake';
import type {ClinicalCase} from '@/lib/casebook';
import {caseContext} from '@/lib/casebook';
import {checkMedicationRegimen} from '@/lib/drug-interaction-rules';

import type {ReviewedInput} from '@/lib/privacy-types';
import type {QuickMedicationReport} from '@/lib/medication-review';

export function CaseMedicationPanel({value,disabled,onCurrentChange,onLabelsChange,onSaveReview}:{value:ClinicalCase;disabled:boolean;onCurrentChange:(text:string)=>void;onLabelsChange:(labels:NonNullable<ClinicalCase['drugLabels']>)=>void;onSaveReview:(id:string,text:string)=>Promise<boolean>}){
 const {t,language}=useWorkspaceLanguage();
 const [quick,setQuick]=useState<QuickMedicationReport|null>(null);
 const [saved,setSaved]=useState(false);
 const [saving,setSaving]=useState(false);
 const reviewSnapshot=useRef<{id:string;current:string;proposed:string;stopped:string;withContext:boolean}>();
 const [checking,setChecking]=useState(false);
 const [error,setError]=useState('');
 const running=useRef(false);
 async function checkCombination(withContext=false){
  if(running.current||disabled||!(current.trim()||proposed.trim()))return;
  running.current=true;setChecking(true);setError('');setQuick(null);setSaved(false);
  try{
   const local=checkMedicationRegimen({current,proposed,stopped});
   const text=JSON.stringify({
    current,proposed,stopped,
    localFindings:local.alerts.slice(0,6).map(item=>JSON.stringify(item).slice(0,300)),
    ...(withContext?{clinicalContext:caseContext(value).slice(0,4000)}:{}),
   });
   const prepared=await fetch('/api/privacy/prepare',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({body:{task:'management',locale:language,sourceLocale:language,retain:false,externalSearch:false,text},finalize:true})});
   if(!prepared.ok)throw Error('Не удалось подготовить данные для проверки (HTTP '+prepared.status+').');
   const {body:cleaned,token}=await prepared.json();
   if(typeof token!=='string'||!cleaned?.text)throw Error('Не удалось подготовить очищенный список.');
   const body:ReviewedInput={...cleaned,privacy:{consent:true,token}};
   const response=await fetch('/api/medications/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const data=await response.json().catch(()=>null);
   if(!response.ok)throw Error(data?.error==='medication_invalid_response'
    ?'Модель вернула неполный или неподходящий ответ. ИИ-проверка не завершена.'
    :data?.error==='medication_model_unavailable'
     ?'Модель проверки не вернула результат. Встроенные предупреждения доступны в этой панели.'
     :'Сервис проверки не ответил успешно (HTTP '+response.status+').');

   if(data?.evidence!=='not_source_verified'||!data.report)throw Error('Сервис не вернул результат проверки.');
   reviewSnapshot.current={id:crypto.randomUUID(),current,proposed,stopped,withContext};
   setQuick(data.report);
  }catch(reason){setError(reason instanceof Error?reason.message:'Проверка сочетаний не завершена.');}
  finally{running.current=false;setChecking(false);}
 }
 function clearCheck(){setQuick(null);setSaved(false);setError('');}
 async function saveReview(){
  const snapshot=reviewSnapshot.current;
  if(!quick||!snapshot||saving||saved||disabled)return;
  setSaving(true);
  try{
   const text=[
    'Проверка лекарств · предварительная оценка модели, источники не верифицированы.',
    snapshot.withContext?'Проверка выполнена с клиническим контекстом.':'Проверены сочетания препаратов.',
    snapshot.current.trim()&&'Текущие препараты: '+snapshot.current.trim(),
    snapshot.proposed.trim()&&'Предлагаемые препараты: '+snapshot.proposed.trim(),
    snapshot.stopped.trim()&&'Отменяемые препараты: '+snapshot.stopped.trim(),
    quick.summary,
    ...quick.interactions.map(item=>item.drugs.join(' + ')+': '+[item.mechanism,item.action,item.monitoring].filter(Boolean).join(' ')),
    ...quick.questions,...quick.limits,
   ].filter(Boolean).join('\n');
   if(await onSaveReview(snapshot.id,text))setSaved(true);
   else setError('Не удалось сохранить проверку в случае.');
  }catch{setError('Не удалось сохранить проверку в случае.');}
  finally{setSaving(false);}
 }

 const [proposedOverride,setProposed]=useState<string>();
 const fromTreatment=proposedTreatmentBlock(value.context);
 const proposed=proposedOverride??fromTreatment;
 const [stopped,setStopped]=useState('');
 const [labelQuery,setLabelQuery]=useState('');
 const medicationNames=(value.currentMedications??'').split(/[\n,;+]/).map(text=>text.trim()).filter(Boolean);
 const current=value.currentMedications??'';
 const candidate=caseMedicationCandidates(value.context);
 const pending=Boolean(candidate)&&mergeConfirmedMedications(current,candidate)!==current;
 const schemes=value.analyses[0]?.result.draft.report?.management.filter(item=>item.medications?.length)??[];
 return <details>
  <summary>{t('Препараты случая · проверить назначения')}</summary>
  <p>{t('Проверка учитывает вводные, материалы и обсуждение случая. Текущий список сохраняется в случае.')}</p>
  {pending&&<section aria-label={t('Препараты из вводных — подтвердите список')}>
   <p>{t('Найден раздел с препаратами. Проверьте актуальность, дозы и статус каждого:')}</p>
   <pre style={{whiteSpace:'pre-wrap'}}>{candidate}</pre>
   <button type="button" disabled={disabled||checking||mergeConfirmedMedications(current,candidate).length>2000} onClick={()=>{clearCheck();onCurrentChange(mergeConfirmedMedications(current,candidate));}}>{t('Подтвердить и добавить в текущий список')}</button>
  </section>}
  {schemes.length>0&&<label>{t('Предложенная схема из последнего разбора')}<select disabled={disabled||checking} value="" onChange={event=>{const scheme=schemes[Number(event.target.value)];if(event.target.value!==''&&scheme){clearCheck();setProposed(scheme.medications!.join('\n'));setStopped(scheme.stoppedMedications?.join('\n')??'');}}}>
   <option value="">{t('Выбрать для проверки — не назначение')}</option>
   {schemes.map((scheme,i)=><option key={i} value={i}>{scheme.option}</option>)}
  </select></label>}
  {proposedOverride===undefined&&fromTreatment&&<p>{t('В поле предполагаемого назначения подставлен раздел «Лечение». Проверьте и при необходимости отредактируйте список.')}</p>}
  <DrugInteractionChecker caseMode hasCaseMaterials={Boolean(value.files.length||value.events.length||value.analyses.length)} stopped={stopped} onStoppedChange={text=>{clearCheck();setStopped(text);}} caseNarrative={value.context} current={current} onCurrentChange={text=>{clearCheck();onCurrentChange(text);}} proposed={proposed} onProposedChange={text=>{clearCheck();setStopped('');setProposed(text);}} disabled={disabled||checking}/>
  <div className="tool-actions">
  <button type="button" disabled={disabled||checking||!(current.trim()||proposed.trim())} onClick={()=>void checkCombination()}>{t(checking?'Проверяем сочетания…':'Проверить сочетания')}</button>
   <button type="button" disabled={disabled||checking||!(current.trim()||proposed.trim())} onClick={()=>void checkCombination(true)}>{t('Уточнить по данным пациента')}</button>
  </div>
  <p><small>{t('Кнопки запускают ИИ-проверку. Перед отправкой текст автоматически очищается.')}</small></p>
  {error&&<p role="status">{t(error)}</p>}
  {quick&&<section aria-label={t('Проверка сочетаний')}>
   <p>{t('Предварительная оценка модели. Источники не верифицированы.')}</p><p>{quick.summary}</p>
   <ul>{quick.interactions.map((item,index)=><li key={index}><strong>{item.drugs.join(' + ')}</strong> · {item.mechanism} {item.action} {item.monitoring}</li>)}</ul>
   {[...quick.questions,...quick.limits].map((item,index)=><p key={index}>{item}</p>)}
   <button type="button" disabled={disabled||saving||saved} onClick={()=>void saveReview()}>{t(saved?'Проверка сохранена':saving?'Сохраняем проверку…':'Сохранить проверку в случае')}</button>
  </section>}
  <details><summary>{t('Инструкции к лекарствам')}</summary>{medicationNames.length>0&&<div>{medicationNames.map((name,i)=><button type="button" key={i} disabled={disabled||checking} onClick={()=>setLabelQuery(name.slice(0,80))}>{name}</button>)}</div>}<DrugLabelPicker key={labelQuery} initialQuery={labelQuery} selected={value.drugLabels} onChange={onLabelsChange} disabled={disabled||checking}/></details>
 </details>;
}
