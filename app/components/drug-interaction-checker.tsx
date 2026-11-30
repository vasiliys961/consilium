'use client';

import {useState} from 'react';
import {checkMedicationRegimen, type MedicationContext, type DrugInteractionAlert, type OrganSafetyAlert} from '@/lib/drug-interaction-rules';
import {useWorkspaceLanguage} from './workspace-language';
import {extractMedicationSafetyContext,medicationContextHintAdvice} from '@/lib/medication-context';
import {readManualMedicationFields} from '@/lib/manual-medication-fields';
import {reviewPatientSafetyFactors,type AllergyStatus,type PregnancyStatus} from '@/lib/medication-patient-factors';
import {reviewOrderDocumentation,type DoseGap} from '@/lib/order-dose-documentation';

export function DrugInteractionAlerts({ alerts }: { alerts: DrugInteractionAlert[] }) {
  const { t } = useWorkspaceLanguage();
  return <>{alerts.map(item => <article key={`${item.url}:${item.first}:${item.second}`}>
    <strong>{item.first} + {item.second}</strong>
    <p><strong>{t(item.severity==='contraindicated'?'Противопоказано':item.severity==='major'?'Значимый риск':'Требуется контроль')}</strong> · {t(item.relation==='current-current'?'Принимаемые':item.relation==='current-proposed'?'Принимаемый + предлагаемый':'Два предлагаемых')}</p>
    <p>{t(item.risk)}</p><p><strong>{t('Механизм:')}</strong> {t(item.mechanism)}</p><p><strong>{t('Применимость:')}</strong> {t(item.conditions)}</p>
    <p>{t(item.action)}</p><p>{t('Мониторинг:')} {t(item.monitoring)}</p><small>{item.source} · {item.section}</small>
    <a href={item.url} target="_blank" rel="noreferrer">DailyMed ↗</a>
  </article>)}</>;
}

function OrganSafetyAlerts({alerts}:{alerts:OrganSafetyAlert[]}){
 const {t}=useWorkspaceLanguage();
 return <>{alerts.map(item=><article key={item.drug+item.risk}>
  <strong>{item.drug} · {t(item.severity==='contraindicated'?'Противопоказано':'Значимый риск')}</strong>
  <p>{t(item.risk)}</p><p>{t(item.action)}</p>
  <a href={item.url} target="_blank" rel="noreferrer">DailyMed · {item.section} ↗</a>
 </article>)}</>;
}

export function DrugInteractionChecker({caseMode=false,hasCaseMaterials=false,stopped:controlledStopped,onStoppedChange,caseNarrative='',sourceContext=caseNarrative,current,onCurrentChange,disabled=false,initialProposed='',proposed:controlledProposed,onReview,onProposedChange,onDetailsChange,reviewLabel}:{caseMode?:boolean;hasCaseMaterials?:boolean;stopped?:string;onStoppedChange?:(text:string)=>void;current?:string;onCurrentChange?:(text:string)=>void;disabled?:boolean;initialProposed?:string;proposed?:string;onReview?:(current:string,proposed:string,details:{stopped:string;alternatives:string;context:MedicationContext;allergyStatus:AllergyStatus;allergenNames:string;pregnancyStatus:PregnancyStatus})=>void;onProposedChange?:(text:string)=>void;onDetailsChange?:()=>void;reviewLabel?:string;caseNarrative?:string;sourceContext?:string}){
  const {t,language}=useWorkspaceLanguage();
  const [standalone,setStandalone]=useState(''),[localProposed,setProposed]=useState(initialProposed);
  const [localStopped,setLocalStopped]=useState(''),[alternatives,setAlternatives]=useState('');
  const stopped=controlledStopped??localStopped;
  const setStopped=(text:string)=>{setLocalStopped(text);onStoppedChange?.(text);};
  const extracted=extractMedicationSafetyContext(sourceContext);
  const [numericEdits,setNumericEdits]=useState<{source:string;values:Partial<Record<'egfr'|'potassium'|'ageYears'|'qtcMs',string>>}>({source:'',values:{}});
  const numeric=(key:'egfr'|'potassium'|'ageYears'|'qtcMs')=>(numericEdits.source===sourceContext?numericEdits.values[key]:undefined)??(extracted.context[key]==null?'':String(extracted.context[key]));
  function editNumeric(key:'egfr'|'potassium'|'ageYears'|'qtcMs',value:string){setNumericEdits(old=>({source:sourceContext,values:{...(old.source===sourceContext?old.values:{}),[key]:value}}));}
  const egfrText=numeric('egfr'),potassiumText=numeric('potassium'),ageText=numeric('ageYears'),qtcText=numeric('qtcMs');
  const setEgfrText=(value:string)=>editNumeric('egfr',value),setPotassiumText=(value:string)=>editNumeric('potassium',value),setAgeText=(value:string)=>editNumeric('ageYears',value),setQtcText=(value:string)=>editNumeric('qtcMs',value);
  const [allergyStatus,setAllergyStatus]=useState<AllergyStatus>('unknown'),[allergenNames,setAllergenNames]=useState(''),[pregnancyStatus,setPregnancyStatus]=useState<PregnancyStatus>('unknown');
  const [flagEdits,setFlagEdits]=useState<{source:string;values:Partial<Record<'decompensatedCirrhosis'|'severeHepaticImpairment'|'activeBleeding',boolean>>}>({source:'',values:{}});
  const flag=(key:'decompensatedCirrhosis'|'severeHepaticImpairment'|'activeBleeding')=>(flagEdits.source===sourceContext?flagEdits.values[key]:undefined)??extracted.context[key]??false;
  function editFlag(key:'decompensatedCirrhosis'|'severeHepaticImpairment'|'activeBleeding',value:boolean){setFlagEdits(old=>({source:sourceContext,values:{...(old.source===sourceContext?old.values:{}),[key]:value}}));}
  const decompensatedCirrhosis=flag('decompensatedCirrhosis'),severeHepaticImpairment=flag('severeHepaticImpairment'),activeBleeding=flag('activeBleeding');
  const setDecompensatedCirrhosis=(value:boolean)=>editFlag('decompensatedCirrhosis',value),setSevereHepaticImpairment=(value:boolean)=>editFlag('severeHepaticImpairment',value),setActiveBleeding=(value:boolean)=>editFlag('activeBleeding',value);
  const manual=readManualMedicationFields({egfr:egfrText,potassium:potassiumText,ageYears:ageText,qtcMs:qtcText});
  const context:MedicationContext={...extracted.context,...manual.context,decompensatedCirrhosis,severeHepaticImpairment,activeBleeding};
  const proposed=controlledProposed??localProposed;
  const active=current??standalone;
  const result=checkMedicationRegimen({current:active,proposed,stopped,alternatives,context});
  const factors=reviewPatientSafetyFactors({current:active,proposed,alternatives,stopped,allergyStatus,allergenNames:allergyStatus==='confirmed'?allergenNames:'',pregnancyStatus});
  const doseReview=reviewOrderDocumentation(proposed,alternatives);
  const alerts=result.alerts,coverage=result.coverage;
  return <section aria-label={t(caseMode?'Проверить назначения':'Локальная проверка сочетаний')}>
    {!caseMode&&<h3>{t('Бесплатная локальная проверка сочетаний')}</h3>}
    {extracted.issues.length>0&&<div role="status">{extracted.issues.map((issue,index)=><p key={index}>{t(issue)}</p>)}{extracted.hints.map((hint,index)=><p key={'hint-'+index}>{t(medicationContextHintAdvice(hint))}</p>)}</div>}
    {!caseMode&&<p>{t('Добавлять препараты можно на любом этапе. Введите действующие вещества по одному на строку, через запятую или плюс. Эта локальная проверка использует только поля ниже; она не извлекает препараты из свободного клинического текста.')}</p>}
    <label>{t('Текущие препараты')}<textarea disabled={disabled} rows={3} maxLength={2000} value={active} onChange={event=>(onCurrentChange??setStandalone)(event.target.value)}/></label>
    <label>{t('Проверить предполагаемое назначение')}<textarea disabled={disabled} rows={2} maxLength={1000} value={proposed} onChange={event=>{setProposed(event.target.value);onProposedChange?.(event.target.value);}}/></label>
    <details hidden={caseMode}><summary>{t('Отменяемые препараты, альтернативы и данные пациента')}</summary>
      <label>{t('Отменены до новой схемы (не входят в текущий приём)')}<textarea rows={2} disabled={disabled} value={stopped} onChange={e=>{setStopped(e.target.value);onDetailsChange?.();}}/></label>
      <label>{t('Взаимоисключающие альтернативы, каждая на отдельной строке')}<textarea rows={2} disabled={disabled} value={alternatives} onChange={e=>{setAlternatives(e.target.value);onDetailsChange?.();}}/></label>
      <label>{t('СКФ, мл/мин/1,73 м² (если известна)')}<input type="number" min="0" max="130" step="0.1" disabled={disabled} value={egfrText} onChange={e=>{setEgfrText(e.target.value);onDetailsChange?.();}}/></label>
      <label>{t('Калий, ммоль/л (если известен)')}<input type="number" min="1.5" max="10" step="0.1" disabled={disabled} value={potassiumText} onChange={e=>{setPotassiumText(e.target.value);onDetailsChange?.();}}/></label>
      <label>{t('Возраст, годы (если известен)')}<input type="number" min="0" max="120" step="1" disabled={disabled} value={ageText} onChange={e=>{setAgeText(e.target.value);onDetailsChange?.();}}/></label>
      <label>{t('QTc, мс (если известен)')}<input type="number" min="250" max="800" step="1" disabled={disabled} value={qtcText} onChange={e=>{setQtcText(e.target.value);onDetailsChange?.();}}/></label>
      <label>{language==='ru'?'Статус лекарственной аллергии':'Drug allergy status'}<select disabled={disabled} value={allergyStatus} onChange={e=>{setAllergyStatus(e.target.value as AllergyStatus);onDetailsChange?.();}}>
        <option value="unknown">{language==='ru'?'Неизвестен':'Unknown'}</option><option value="confirmed">{language==='ru'?'Подтверждённые аллергены':'Confirmed allergens'}</option><option value="none_reported">{language==='ru'?'Аллергия не заявлена (не проверено)':'None reported (not verified)'}</option>
      </select></label>
      {allergyStatus==='confirmed'&&<label>{language==='ru'?'Подтверждённые действующие вещества, по одному в строке':'Confirmed allergen ingredients, one per line'}<textarea rows={2} maxLength={1000} disabled={disabled} value={allergenNames} onChange={e=>{setAllergenNames(e.target.value);onDetailsChange?.();}}/></label>}
      <label>{language==='ru'?'Статус беременности':'Pregnancy status'}<select disabled={disabled} value={pregnancyStatus} onChange={e=>{setPregnancyStatus(e.target.value as PregnancyStatus);onDetailsChange?.();}}>
        <option value="unknown">{language==='ru'?'Неизвестен':'Unknown'}</option><option value="pregnant">{language==='ru'?'Подтверждена':'Confirmed pregnant'}</option><option value="not_pregnant">{language==='ru'?'Не беременна (со слов врача)':'Not pregnant (clinician reported)'}</option><option value="not_applicable">{language==='ru'?'Неприменимо':'Not applicable'}</option>
      </select></label>
      <label><input type="checkbox" disabled={disabled} checked={activeBleeding} onChange={e=>{setActiveBleeding(e.target.checked);onDetailsChange?.();}}/>{t('Подтверждённое активное патологическое кровотечение')}</label>
      <label><input type="checkbox" disabled={disabled} checked={decompensatedCirrhosis} onChange={e=>{setDecompensatedCirrhosis(e.target.checked);onDetailsChange?.();}}/>{t('Подтверждённый декомпенсированный цирроз')}</label>
      <label><input type="checkbox" disabled={disabled} checked={severeHepaticImpairment} onChange={e=>{setSevereHepaticImpairment(e.target.checked);onDetailsChange?.();}}/>{t('Подтверждённая тяжёлая печёночная недостаточность')}</label>
    </details>
    {manual.issues.length>0&&<p role="status" aria-live="polite">{language==='ru'?'Проверьте или очистите некорректные числовые поля. Неподтверждённые значения не используются: ':'Check or clear invalid numeric fields. Unconfirmed values are not used: '}{manual.issues.map(issue=>({egfr:'eGFR',potassium:language==='ru'?'Калий':'Potassium',ageYears:language==='ru'?'Возраст':'Age',qtcMs:'QTc'}[issue.field])).join(', ')}.</p>}
    {factors.issues.length>0&&<p role="status" aria-live="polite">{language==='ru'?'Уточните противоречивый или неполный анамнез аллергии; результат не проверен.':'Confirm incomplete or contradictory allergy history; screening is unresolved.'}</p>}
    {factors.findings.length>0&&<section aria-label={language==='ru'?'Совпадения аллергенов':'Allergen ingredient matches'}><strong>{language==='ru'?'Возможная связь лекарства с заявленной аллергией — требуется врачебная проверка':'Possible allergy-related medicine match — clinician review required'}</strong><ul>{factors.findings.map((f,i)=><li key={i}>{f.drug} / {f.allergen} · {f.alternative??f.scope} · {f.kind==='class_review'?(language==='ru'?'сходный класс, требует уточнения':'related class, confirm'):(language==='ru'?'то же действующее вещество':'same ingredient')}</li>)}</ul></section>}
    {factors.pregnancyReview.length>0&&<p role="status">{language==='ru'?'Беременность подтверждена: отдельно проверьте применимость инструкции для каждого препарата/альтернативы. Автоматической оценки безопасности для плода нет.':'Pregnancy confirmed: check pregnancy-specific labeling for every drug and alternative. Fetal safety has not been assessed.'} {factors.pregnancyReview.length}</p>}
    {doseReview.entries.some(entry=>entry.gaps.length>0)&&<details><summary>{language==='ru'?'Неполные данные назначения — требуется уточнение':'Incomplete medication orders — clarification required'}</summary><ul>{doseReview.entries.filter(entry=>entry.gaps.length>0).slice(0,16).map((entry,i)=>{
       const names:Record<DoseGap,string>=language==='ru'
        ?{amount_or_unit:'доза/единица',concentration_only:'указана концентрация, не вводимое количество',route:'путь введения',frequency:'кратность',patient_weight:'масса тела для mg/kg',invalid_units:'недопустимая единица'}
        :{amount_or_unit:'amount/unit',concentration_only:'concentration is not an administered amount',route:'route',frequency:'frequency',patient_weight:'patient weight for mg/kg',invalid_units:'invalid unit'};
       return <li key={i}><strong>{entry.order}</strong>{entry.alternative?' · '+entry.alternative:''}: {entry.gaps.map(g=>names[g]).join('; ')}</li>;
      })}</ul></details>}
    {doseReview.unexaminedAlternatives>0&&<p role="status">{language==='ru'?'Часть альтернатив не проверена: ':'Some alternatives were not checked: '}{doseReview.unexaminedAlternatives}</p>}
    {factors.doseVerificationRequired&&<p>{language==='ru'?'Доза, путь, кратность и противопоказания по беременности/аллергиям не прошли полную проверку.':'Dose, route, frequency, and pregnancy/allergy contraindications have not been fully verified.'}</p>}
    {onReview&&<button type="button" disabled={disabled||manual.issues.length>0||factors.issues.length>0||!(active.trim()||proposed.trim()||(caseMode&&(caseNarrative.trim()||hasCaseMaterials)))} onClick={()=>onReview(active,proposed,{stopped,alternatives,context,allergyStatus,allergenNames,pregnancyStatus})}>{t(reviewLabel??'Проверить весь список одной недорогой моделью (платный запрос)')}</button>}{caseMode&&<><OrganSafetyAlerts alerts={result.organAlerts}/><DrugInteractionAlerts alerts={alerts}/></>}<details hidden={caseMode} open={!caseMode}><summary>{t('Локальная проверка сочетаний')}</summary><p>{t('Охват локального списка:')} {coverage.ruleCount} {t('правила. Это не полная база лекарственных взаимодействий.')}</p>{!!(active.trim()||proposed.trim()||alternatives.trim())&&<div aria-live="polite"><p>{t('Распознано в локальном списке:')} {coverage.recognized.join('; ')||t('нет')}</p>{coverage.unrecognized.length>0&&<p>{t('Не охвачены локальными правилами:')} {coverage.unrecognized.join('; ')}</p>}<OrganSafetyAlerts alerts={result.organAlerts}/>
      {alerts.length?<DrugInteractionAlerts alerts={alerts}/>:<p>{t('В доступных правилах совпадений нет. Это не подтверждает совместимость; для остальных сочетаний нужен отдельный разбор и проверка источников.')}</p>}
      {result.missing.length>0&&<p>{t('Для решения требуется уточнить:')} {result.missing.join('; ')}</p>}
      {result.stopped.length>0&&<p>{t('Исключены из действующей схемы:')} {result.stopped.join('; ')}</p>}
      {result.alternatives.length>0&&<details><summary>{t('Альтернативы проверены отдельно (не совместный приём)')}</summary>{result.alternatives.map(item=><article key={item.name}><strong>{item.name}</strong>
       <OrganSafetyAlerts alerts={item.organAlerts}/>
       {item.alerts.length?<DrugInteractionAlerts alerts={item.alerts}/>:<p>{t('Локальных совпадений нет; безопасность не установлена.')}</p>}
       {item.missing.length>0&&<p>{t('Для решения требуется уточнить:')} {item.missing.join('; ')}</p>}
       {item.unrecognized.length>0&&<p>{t('Не охвачены локальными правилами:')} {item.unrecognized.join('; ')}</p>}
      </article>)}</details>}
     </div>}</details>
  </section>;
}
