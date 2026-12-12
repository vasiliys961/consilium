import type {ClinicalCase} from './casebook.ts';
import type {CaseFile} from './conductor.ts';
import type {MaterialVersions} from './case-turn.ts';
import {materialCoverage,sourceMatches} from './case-material-coverage.ts';
import {studyReportsText} from './study-report.ts';
export type SavedStudy={id:string;analysisId?:string;source:string;at:string;modality:string;text:string;files:CaseFile[]};
/** Reuse saved descriptions only. A missing/replaced source never gains a new preview. */
export function savedCaseStudies(value:ClinicalCase,versions:MaterialVersions):SavedStudy[]{
 const entries:SavedStudy[]=[];
 for(const analysis of value.analyses){const covered=materialCoverage(value,analysis,versions).filter(row=>row.group==='files'&&['submitted','processed','notRead'].includes(row.state));
  for(const [index,report] of (analysis.result.draft.studyReports??[]).entries()){
   const text=studyReportsText([{...report,source:''}],'').trim();if(!text.trim())continue;
   const files=covered.filter(row=>sourceMatches(row.file,report.source,value.files)).map(row=>row.file);const profiles=[...new Set(files.map(file=>file.imageProfile).filter(profile=>profile&&profile!=='auto'))];const modality=report.modality.toLowerCase()==='radiology'&&profiles.length===1?profiles[0]!:report.modality.toLowerCase();
   entries.push({id:analysis.id+':'+index,analysisId:analysis.id,source:report.source,at:analysis.at,modality,text,files});
  }
 }
 for(const report of value.moduleReports??[]){const files=value.files.filter(file=>file.includeInAnalysis!==false&&file.sha256&&report.fileKeys.includes(file.sha256));const profiles=[...new Set(files.map(file=>file.imageProfile).filter(Boolean))];entries.push({id:'module:'+report.id,source:report.sources.join(' · '),at:report.at,modality:profiles.length===1?profiles[0]!:'radiology',text:report.text,files});}
 const unique=new Map<string,SavedStudy>();for(const entry of entries){const key=JSON.stringify([entry.source,entry.modality,entry.text]);const old=unique.get(key);if(!old||old.at<entry.at)unique.set(key,entry);}return [...unique.values()].sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id));
}
export function compareSavedStudies(before:SavedStudy|undefined,after:SavedStudy|undefined){
 if(!before||!after||before.id===after.id||before.modality!==after.modality||['unknown','general','radiology','auto'].includes(before.modality))return 'notComparable' as const;
 return before.text.trim()===after.text.trim()?'sameDescription' as const:'differentDescription' as const;
}
