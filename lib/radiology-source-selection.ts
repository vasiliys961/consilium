import type {ClinicalCase} from './casebook.ts';
import {materialKey,materialRoute} from './material-routing.ts';
import {radiologySourceStatus} from './c11-module-overview.ts';
import {catalogZip} from '../packages/intake/zip.ts';
import {safeArchivePath,hiddenArchivePath} from '../packages/intake/archive-path.ts';

/** A saved report or material link never falls back to all case files. */
export function radiologySourceSelection(value:ClinicalCase,request:{material?:string|null;report?:string|null}){
 const candidates=value.files.filter(file=>materialRoute(file)==='radiology');
 const report=request.report?value.moduleReports?.find(item=>item.id===request.report):undefined;
 if(request.report){
  if(!report||radiologySourceStatus(value,report)!=='linked')return {files:[],choices:[],error:'Связь с исходными материалами не подтверждена.'};
  const keys=new Set(report.fileKeys.map(key=>key.toLowerCase()));
  const files=value.files.filter(file=>keys.has(file.sha256?.toLowerCase()??''));
  if(request.material&&!files.some(file=>materialKey(file)===request.material))return {files:[],choices:[],error:'Выбранный материал больше не доступен в случае.'};
  return {files:request.material?files.filter(file=>materialKey(file)===request.material):files,choices:[],report};
 }
 if(request.material){
  const files=value.files.filter(file=>materialKey(file)===request.material&&(materialRoute(file)==='radiology'||file.image&&materialRoute(file)==='general'));
  return files.length===1?{files,choices:[]}:{files:[],choices:[],error:'Выбранный материал больше не доступен в случае.'};
 }
 return candidates.length>1?{files:[],choices:candidates}:{files:candidates,choices:[]};
}
export function radiologySavedReportHref(caseId:string,reportId:string){return '/radiology?'+new URLSearchParams({case:caseId,returnCase:caseId,report:reportId});}
export function radiologyDicomEntries(bytes:Uint8Array){return catalogZip(bytes,'full').filter(entry=>safeArchivePath(entry.name)&&!hiddenArchivePath(entry.name)&&/\.(dcm|dicom)$/i.test(entry.name));}
