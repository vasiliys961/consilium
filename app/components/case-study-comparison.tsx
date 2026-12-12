'use client';
import {useState} from 'react';
import type {ClinicalCase} from '@/lib/casebook';
import type {MaterialVersions} from '@/lib/case-turn';
import {savedCaseStudies,compareSavedStudies,type SavedStudy} from '@/lib/case-study-comparison';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {MaterialSourceView} from './material-source-view';
import {useWorkspaceLanguage} from './workspace-language';
import styles from '@/app/workspace.module.css';
export function CaseStudyComparison({value,versions,disabled,onDiscuss}:{value:ClinicalCase;versions?:MaterialVersions;disabled:boolean;onDiscuss:(before:SavedStudy,after:SavedStudy)=>void}){
 const {language,t}=useWorkspaceLanguage(),[beforeId,setBefore]=useState(''),[afterId,setAfter]=useState(''),c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 if(!versions)return null;const entries=savedCaseStudies(value,versions);if(entries.length<2)return null;
 const after=entries.find(entry=>entry.id===afterId)??entries[0],before=entries.find(entry=>entry.id===beforeId)??entries.find(entry=>entry.id!==after.id&&entry.modality===after.modality)??entries[1];const state=compareSavedStudies(before,after);
 const label=(entry:SavedStudy)=>new Date(entry.at).toLocaleString(language)+' · '+entry.modality+' · '+entry.source;
 return <details className={styles.studyComparison}><summary>{c('compareSaved')} · {entries.length}</summary><p>{c('compareHint')}</p>
  <div className={styles.sourceCompare}>{[{entry:before,set:setBefore,title:c('before')},{entry:after,set:setAfter,title:c('after')}].map(({entry,set,title},index)=>{return <section key={index}><label>{title}<select aria-label={title} disabled={disabled} value={entry.id} onChange={event=>set(event.target.value)}>{entries.map(option=><option key={option.id} value={option.id}>{label(option)}</option>)}</select></label>
   <small>{t('Сохранено')} · {new Date(entry.at).toLocaleString(language)}</small><div className={styles.coverageGrid}>{entry.files.map((file,i)=><MaterialSourceView key={i} compact file={file} description={entry.text}/>)}</div><pre className={styles.materialText}>{entry.text}</pre></section>;})}</div>
  <p role="status">{c(state)}</p><button type="button" disabled={disabled||before.id===after.id} onClick={()=>onDiscuss(before,after)}>{c('discussComparison')}</button>
 </details>;
}
