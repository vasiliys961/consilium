'use client';
import {CaseResponseMaterials} from './case-response-materials';
import type {MaterialVersions} from '@/lib/case-turn';
import type {Analysis} from '@/lib/casebook';
import {chronologicalAnalyses} from '@/lib/case-dialogue-ui';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {imageModelLabel} from '@/packages/medical-images/routing';
import {memo,useEffect,useState,type ReactNode} from 'react';
import {synthesisStatus} from '@/lib/synthesis-status';
import {latestCaseSummary} from '@/lib/case-followup';
import {analysisDisplayTitle} from '@/lib/case-result-display';
import ReactMarkdown from 'react-markdown';
import {caseSignature,type ClinicalCase} from '@/lib/casebook';
import {ClinicalReportView} from './clinical-report';
import {GenomicReviewView} from './genomic-review';
import {MedicationReviewView} from './drug-label-picker';
import {StudyReports} from './study-reports';
import {ClinicalSourcesPanel} from './clinical-sources-panel';
import {medicationRisksForFeed} from '@/lib/clinical-feed-risks';
import {councilPerspectiveLabel} from '@/lib/adaptive-council';
import {useWorkspaceLanguage} from './workspace-language';
import styles from '@/app/workspace.module.css';

const roleNames={hypothesis:'Гипотезы',testChooser:'Обследования',challenger:'Критическая проверка',stewardship:'Безопасность лечения',checklist:'Итог консилиума'};
export const CaseFeed=memo(function CaseFeed({value,busy,onCouncil,onDecision,onFocus,initialEditor,currentVersions,onUseDecision}:{value:ClinicalCase;busy:boolean;onCouncil?:()=>void;onDecision:()=>void;onFocus?:(id:string,checked:boolean)=>void;initialEditor?:ReactNode;currentVersions?:MaterialVersions;onUseDecision?:(analysis:Analysis)=>void}){
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const {t,language}=useWorkspaceLanguage();const c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 useEffect(()=>{if(window.location.hash==='#case-discussion')document.getElementById('case-discussion')?.scrollIntoView({block:'start'});},[value.id]);
 const dynamicsLabel=(analysis:ClinicalCase['analyses'][number])=>analysis.dynamics
  ? ' · '+t('Разбор в динамике')+' · '+new Date(analysis.dynamics.startedAt).toLocaleString(language,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  : '';
 return <section id="case-discussion" aria-label={t('Лента разбора')} className={styles.feed}>
  <details className={styles.feedInitial}><summary>{t('Исходные жалобы, анамнез и данные осмотра')}</summary>{initialEditor??<><p>{value.analyses.at(-1)?.clinicalContext||value.context||t('Не добавлены')}</p><p>{value.question}</p></>}</details>
  {chronologicalAnalyses(value.analyses).map((analysis,chronologicalIndex)=>{
   const index=value.analyses.length-1-chronologicalIndex;
   const result=analysis.result;const number=value.analyses.length-index;const newest=index===0;
   const reports=result.draft.studyReports??[];
   const opinions=[
     ...(result.visualReadings??[]).flatMap(item=>item.secondOpinion?[{source:item.source, text:item.secondOpinion.reading, ...item.secondOpinion}]:[]),
     ...(result.readings??[]).flatMap(item=>item.secondOpinion?[{source:item.source, ...item.secondOpinion}]:[]),
   ];
   const sources=Array.from(new Set([...reports.map(report=>report.source),...opinions.map(item=>item.source)]));
   const final=result.voices.find(voice=>voice.id==='checklist');
   const missing=result.voices.filter(voice=>voice.status!=='done');
   const medicationRisks=medicationRisksForFeed(result.draft.report);
   const entry = <article key={analysis.id} id={`analysis-${analysis.id}`} tabIndex={-1} className={`${styles.feedEntry} ${newest?styles.feedLatest:''}`}>
    <header className={styles.feedHeader}><span>{t(analysis.execution==='discussion'?'Обсуждение':'Разбор')} {number}{dynamicsLabel(analysis)}{analysis.kind==='summary'?' · '+t('Резюме'):analysis.kind==='council'?' · '+t('Консилиум'):''}</span><time dateTime={analysis.at}>{new Date(analysis.at).toLocaleString(language,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></header>
    <h3>{t(analysisDisplayTitle(analysis))}</h3>{onFocus&&<label className={styles.focusChoice}><input type="checkbox" disabled={busy} checked={value.discussionFocus?.includes(analysis.id)??false} onChange={event=>onFocus(analysis.id,event.target.checked)}/>{c('focus')}</label>}
    {analysis.execution==='discussion'&&<p>{t('Ответ по сохранённым результатам. Файлы и источники повторно не обрабатываются; новый поиск не запускается.')}</p>}
    <small>{result.clinicalDraft==='generated'?t('ЧЕРНОВИК · ПРОВЕРИТЬ ВРАЧУ'):t('РАЗБОР НЕ ЗАВЕРШЁН')}</small>
    {(analysis.newFacts||Boolean(analysis.dynamics?.files.length))&&<details open={analysis.dynamics?true:undefined}>
      <summary>{t('Новые данные этого этапа')}</summary>
      {analysis.newFacts&&<p className={styles.voiceText}>{analysis.newFacts}</p>}
      {Boolean(analysis.dynamics?.files.length)&&<ul>{analysis.dynamics?.files.map((file,index)=><li key={index}>{file}</li>)}</ul>}
    </details>}
    {newest&&analysis.inputSignature&&analysis.inputSignature!==caseSignature(value)&&<p role="status">{t('После этого разбора данные случая изменились. Учтите новые сведения перед решением; прежний ответ не пересчитывался.')}</p>}
    {synthesisStatus(result)&&<p role="alert">{t(synthesisStatus(result))}</p>}
    <section className={styles.feedAnswer}>
      <h4>{t(result.clinicalDraft==='generated'?(newest&&latestCaseSummary(value)?.previous?'Предыдущий итог · новые данные ещё не учтены':'Итог разбора'):'Разбор не завершён')}</h4>
      <ReactMarkdown skipHtml disallowedElements={['img','a']} unwrapDisallowed>{result.draft.summary}</ReactMarkdown>
    </section>
    <div className={styles.responseActions}><button type="button" aria-pressed={!expanded[analysis.id]} onClick={()=>setExpanded(state=>({...state,[analysis.id]:false}))}>{c('brief')}</button><button type="button" aria-pressed={Boolean(expanded[analysis.id])} onClick={()=>setExpanded(state=>({...state,[analysis.id]:true}))}>{c('detailed')}</button>{onUseDecision&&result.clinicalDraft==='generated'&&<button type="button" disabled={busy||value.status==='closed'} onClick={()=>onUseDecision(analysis)}>{c('useDecision')}</button>}</div>
    <CaseResponseMaterials value={value} analysis={analysis} versions={currentVersions}/>
    <ClinicalSourcesPanel value={value} analysis={analysis} index={index}/>
    {medicationRisks.risks.length>0&&<section aria-label={t('Лекарственные риски · проверить врачу')} style={{borderLeft:'3px solid #b07c42',padding:'7px 14px',margin:'12px 0',background:'rgba(184,129,57,.06)'}}>
      <h4 style={{margin:'0 0 5px'}}>{t('Перед назначением: важные лекарственные риски')}</h4>
      <ul style={{margin:'6px 0'}}>{medicationRisks.risks.map((risk,i)=><li key={i}><strong>{risk.option}:</strong> {risk.severity==='contraindicated'?t('Противопоказание: '):''}{risk.risk}</li>)}</ul>
      {medicationRisks.remaining>0&&<small>{t('Дополнительные предупреждения в подробном плане:')} {medicationRisks.remaining}.</small>}
      <small style={{display:'block'}}>{t('Это предварительная проверка отдельных вариантов. Отсутствие предупреждения не подтверждает совместимость препаратов.')}</small>
    </section>}
    {result.validationWarnings?.map((warning,i)=><p role="alert" key={i}>{warning}</p>)}
    {analysis.reusedSources?.length ? <small>{t('Использованы ранее прочитанные исследования:')} {analysis.reusedSources.join(', ')}. {t('Повторное чтение изображений не выполнялось.')}</small>:null}
     {result.voices.length>0&&<section aria-label={t('Итог консилиума')}>
       <h4>{t('Итог консилиума')}</h4>
       {final?.status==='done'?<p className={styles.voiceText}>{final.text}</p>:<p role="status">{t('Итог консилиума не получен. Сохранённые мнения можно посмотреть ниже; обсуждение нельзя считать завершённым.')}</p>}
       {missing.length>0&&<p role="status">{t('Требуется дополнительная оценка:')} {missing.map(voice=>t(roleNames[voice.id])).join(', ')}.</p>}
       {onCouncil&&newest&&missing.length>0&&<button disabled={busy} onClick={onCouncil}>{t("Повторить весь консилиум (платно)")}</button>}
       <details data-testid="council-clinical-opinions">
         <summary>{t("Мнения и клинические проверки")} · {result.voices.filter(voice=>voice.status==='done').length}/{result.voices.length}</summary>
         {result.voices.some(v=>v.clinicalPerspective)&&<small style={{display:'block',marginBottom:8}}>
           {t("Это ракурсы анализа ИИ; не отдельные консультации врачей.")}
         </small>}
         {result.voices.filter(voice=>voice.id!=='checklist').map(voice=><section key={voice.id}>
           <h4>{t(roleNames[voice.id])}{voice.clinicalPerspective?' · '+councilPerspectiveLabel(voice.clinicalPerspective,language):''}</h4>
           <p className={styles.voiceText}>{voice.status==='done'?voice.text:t(voice.failure==='deadline'?'Время ответа истекло':voice.failure==='truncated'?'Ответ не завершён: достигнут лимит':'Ответ не получен')}</p>
         </section>)}
         <details data-testid="council-technical-models">
           <summary>{t("Технические сведения: модели и резервирование")}</summary>
           <p className={styles.voiceText} style={{fontSize:15}} data-testid="council-actual-models">
             {result.voices.map(v=>t(roleNames[v.id])+' — '+(v.status==='done'?(v.model??'unknown'):(t("не ответил")))+
               (v.fallbackFrom?(t(" (резерв вместо "))+v.fallbackFrom+')':'')).join(' · ')}
           </p>
         </details>
       </details>
     </section>}
    {result.ledger.filter(entry=>entry.genetics?.review).map(entry=><details key={entry.source}><summary>{entry.source} · {t('Генетический разбор')}</summary><GenomicReviewView finding={entry.genetics!}/></details>)}
    {result.medicationReview&&<details><summary>{t('Проверка инструкций к препаратам')}</summary><MedicationReviewView review={result.medicationReview}/></details>}
    {result.clinicalDraft==='generated'&&result.draft.report&&<section aria-label={t('Краткое резюме')}><h4>{t('Следующий шаг')}</h4><p>{result.draft.report.tactics?.nextStep||result.draft.report.problem}</p>{result.draft.report.questions.length>0&&<><h4>{t('Уточнить перед решением')}</h4><ul>{result.draft.report.questions.map((question,i)=><li key={i}>{question}</li>)}</ul></>}</section>}
    {result.draft.report&&<details className={styles.feedDetails} open={Boolean(expanded[analysis.id])} onToggle={event=>{const open=event.currentTarget.open;setExpanded(state=>Boolean(state[analysis.id])===open?state:{...state,[analysis.id]:open});}}><summary>{t('Обоснование, тактика и уточняющие вопросы')}</summary><ClinicalReportView report={result.draft.report} citations={result.citations}/></details>}
    {sources.length>0&&<section className={styles.feedStudies}><h4>{t('Результаты по материалам')}</h4>
      {sources.map(source=>{
        const items=reports.filter(report=>report.source===source);
        const label=Array.from(new Set(items.map(report=>report.modality))).join(' · ')||source;
        return <details key={source} open={Boolean(expanded[analysis.id])}><summary>{label}{sources.some(other=>other!==source&&reports.some(report=>report.source===other&&report.modality===label))?' · '+source:''}</summary>
          <small>{t('Исходный файл')} · {source}</small>
          <StudyReports reports={items}/>
          {opinions.filter(item=>item.source===source).map((item,i)=><section key={i}><h4>{t('Второе мнение')} · {label}</h4>
            {item.mode==='informed'&&<small>{t('Проверка с учётом первого ответа')}</small>}
            <p>{item.status==='completed'?item.text:t('Второе мнение не получено.')}</p>
            <small>{imageModelLabel(item.model??'')}</small></section>)}
        </details>;
      })}
    </section>}

    {result.draft.statements.length>0&&<details><summary>{t('Утверждения и привязка к источникам')} · {result.draft.statements.length}</summary>{result.draft.statements.map((statement,i)=><p key={i}>{statement.text}<br/><small>{statement.source||t('Источник не подтверждён · вывод модели')}{statement.held?' · '+t('ТРЕБУЕТ ПРОВЕРКИ'):''}</small></p>)}</details>}
    <details><summary>{t('Что обработано и расход')}</summary>{result.ledger.map((entry,i)=><p key={i}>{entry.source} · {entry.status==='read'?t('прочитано'):t('не оценено')}{entry.reason?' · '+entry.reason:''}</p>)}{result.unassessed.length>0&&<p>{t('Не оценено:')} {result.unassessed.join(', ')}</p>}<p>${result.cost.totalUsd.toFixed(4)}{result.cost.usageComplete===false?' · '+t('Расчётная стоимость неполная'):''}</p><details><summary>{t('Контекст этого этапа')}</summary><pre>{analysis.context}</pre></details></details>
    {newest&&analysis.kind==='summary'&&result.clinicalDraft==='generated'&&<button disabled={busy} onClick={onDecision}>{t('Открыть проект решения врача →')}</button>}

   </article>;
   return newest ? entry : <details key={analysis.id}><summary>{t('Предыдущий разбор')} {number} · {t(analysisDisplayTitle(analysis))}{dynamicsLabel(analysis)}</summary>{entry}</details>;
  })}

 </section>;
});
