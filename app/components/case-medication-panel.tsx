'use client';
import {useState} from 'react';
import {DrugInteractionChecker} from './drug-interaction-checker';
import {DrugLabelPicker} from './drug-label-picker';
import {useWorkspaceLanguage} from './workspace-language';
import {caseMedicationCandidates,mergeConfirmedMedications} from '@/lib/case-medication-intake';
import type {ClinicalCase} from '@/lib/casebook';
import type {MedicationReviewDetails} from '@/lib/medication-review-facts';

export function CaseMedicationPanel({value,disabled,onCurrentChange,onLabelsChange,onReview}:{value:ClinicalCase;disabled:boolean;onCurrentChange:(text:string)=>void;onLabelsChange:(labels:NonNullable<ClinicalCase['drugLabels']>)=>void;onReview?: (active:string,proposed:string,details:MedicationReviewDetails)=>void}){
 const {t}=useWorkspaceLanguage();
 const [proposed,setProposed]=useState('');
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
   <button type="button" disabled={disabled||mergeConfirmedMedications(current,candidate).length>2000} onClick={()=>onCurrentChange(mergeConfirmedMedications(current,candidate))}>{t('Подтвердить и добавить в текущий список')}</button>
  </section>}
  {schemes.length>0&&<label>{t('Предложенная схема из последнего разбора')}<select disabled={disabled} value="" onChange={event=>{const scheme=schemes[Number(event.target.value)];if(event.target.value!==''&&scheme){setProposed(scheme.medications!.join('\n'));setStopped(scheme.stoppedMedications?.join('\n')??'');}}}>
   <option value="">{t('Выбрать для проверки — не назначение')}</option>
   {schemes.map((scheme,i)=><option key={i} value={i}>{scheme.option}</option>)}
  </select></label>}
  <DrugInteractionChecker caseMode hasCaseMaterials={Boolean(value.files.length||value.events.length||value.analyses.length)} stopped={stopped} onStoppedChange={setStopped} caseNarrative={value.context} current={current} onCurrentChange={onCurrentChange} proposed={proposed} onProposedChange={setProposed} onReview={onReview} reviewLabel={t('Проверить назначения')} disabled={disabled}/>
  <details><summary>{t('Инструкции к лекарствам')}</summary>{medicationNames.length>0&&<div>{medicationNames.map((name,i)=><button type="button" key={i} disabled={disabled} onClick={()=>setLabelQuery(name.slice(0,80))}>{name}</button>)}</div>}<DrugLabelPicker key={labelQuery} initialQuery={labelQuery} selected={value.drugLabels} onChange={onLabelsChange} disabled={disabled}/></details>
 </details>;
}
