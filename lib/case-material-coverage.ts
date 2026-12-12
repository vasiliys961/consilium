import type {Analysis,ClinicalCase} from './casebook.ts';
import type {CaseFile} from './conductor.ts';
import {analysisMaterialVersions,type MaterialVersions} from './case-turn.ts';
import {studyReportsText} from './study-report.ts';
export type CoverageState='newMaterial'|'submitted'|'processed'|'notRead'|'excluded'|'unknownVersion';
export type MaterialCoverage={file:CaseFile;group:'files'|'references';state:CoverageState;description:string};
function sourceId(file:CaseFile){if(file.clientId)return file.clientId.toLowerCase();const hash=file.sha256?.toLowerCase();return hash&&/^[a-f0-9]{64}$/.test(hash)?`${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20,32)}`:null;}
/** Exact source identity, never guess between two attachments with the same name. */
export function sourceMatches(file:CaseFile,source:string,files:readonly CaseFile[],clientId?:string,sha256?:string|null){
 const id=sourceId(file),candidate=clientId?.toLowerCase()??source.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0]?.toLowerCase();
 if(candidate)return Boolean(id&&candidate===id);
 if(sha256&&file.sha256)return sha256.toLowerCase()===file.sha256.toLowerCase();
 return source===file.name&&files.filter(item=>item.name===source).length===1;
}
export function materialCoverage(value:ClinicalCase,analysis:Analysis,versions:MaterialVersions):MaterialCoverage[]{
 let hasSnapshot=Boolean(analysis.materialVersions);
 if(!hasSnapshot)try{const key=JSON.parse(analysis.materialsKey??'null');hasSnapshot=Array.isArray(key)&&Array.isArray(key[1])&&Array.isArray(key[2]);}catch{}
 const recorded=analysisMaterialVersions(analysis),all=[...value.files,...value.library??[]];
 return (['files','references'] as const).flatMap(group=>{
  let index=0;const list=group==='files'?value.files:value.library??[];
  return list.map(file=>{
   const selected=file.includeInAnalysis!==false,current=selected?versions[group][index++]:undefined;
   if(!selected)return {file,group,state:'excluded' as const,description:''};
   if(!current)return {file,group,state:'unknownVersion' as const,description:''};
   if(!recorded[group].includes(current))return {file,group,state:hasSnapshot?'newMaterial' as const:'unknownVersion' as const,description:''};
   const ledger=analysis.result.ledger.filter(row=>sourceMatches(file,row.source,all,row.clientId,row.sha256));
   const reports=(analysis.result.draft.studyReports??[]).filter(report=>sourceMatches(file,report.source,all));
   const visual=(analysis.result.visualReadings??[]).filter(report=>sourceMatches(file,report.source,all));
   const readings=(analysis.result.readings??[]).filter(report=>sourceMatches(file,report.source,all));
   const description=[reports.length?studyReportsText(reports,''):null,...visual.map(report=>[report.reading,...report.limitations??[]].join('\n')),...readings.filter(report=>report.status==='done').map(report=>report.text)].filter(Boolean).join('\n\n');
   const state:CoverageState=ledger.length?(ledger.some(row=>row.status==='read')?'processed':'notRead'):'submitted';
   return {file,group,state,description};
  });
 });
}
/** Panel status must not imply a new upload while the version plan is loading
 * or when a version is already known to the planner from another response. */
export function visibleMaterialState(file:CaseFile,coverage:CoverageState|undefined,queued:boolean,hasHistory:boolean):CoverageState{
 if(file.includeInAnalysis===false)return 'excluded';
 if(!coverage)return !hasHistory&&queued?'newMaterial':'unknownVersion';
 return coverage==='newMaterial'&&hasHistory&&!queued?'unknownVersion':coverage;
}
/** Local editor operation; never changes a physician's existing wording. */
export function appendDecisionProposal(existing:string,proposal:string){const next=proposal.trim();return !next||existing.includes(next)?existing:[existing.trimEnd(),next].filter(Boolean).join('\n\n');}
