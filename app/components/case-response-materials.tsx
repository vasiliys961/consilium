'use client';
import type {Analysis,ClinicalCase} from '@/lib/casebook';
import type {MaterialVersions} from '@/lib/case-turn';
import {materialCoverage} from '@/lib/case-material-coverage';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {MaterialSourceView} from './material-source-view';
import {useWorkspaceLanguage} from './workspace-language';
import styles from '@/app/workspace.module.css';
export function CaseResponseMaterials({value,analysis,versions}:{value:ClinicalCase;analysis:Analysis;versions?:MaterialVersions}){
 const {language}=useWorkspaceLanguage(),c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 if(!versions)return null;const rows=materialCoverage(value,analysis,versions);if(!rows.length)return null;
 const included=rows.filter(row=>['submitted','processed','notRead'].includes(row.state)),added=rows.filter(row=>row.state==='newMaterial'),unread=rows.filter(row=>row.state==='notRead'),unknown=rows.filter(row=>row.state==='unknownVersion');
 return <details className={styles.responseMaterials}><summary>{c('coverage')} · {included.length}{added.length>0&&<span> · {c('newMaterial')}: {added.length}</span>}{unread.length>0&&<span> · {c('notRead')}: {unread.length}</span>}{unknown.length>0&&<span> · {c('unknownVersion')}: {unknown.length}</span>}</summary>
  <div className={styles.coverageGrid}>{rows.map((row,index)=><div key={row.group+index}><MaterialSourceView file={row.file} compact description={row.description}/><span className={styles.materialStatus} data-state={row.state}>{c(row.state)}</span></div>)}</div>
 </details>;
}
