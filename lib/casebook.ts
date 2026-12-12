import {validReference,type Reference} from './reference-types.ts';
import {validDrugSelections} from './drug-labels.ts';
import {mergeGeneticsIntoCase,geneticsWorkspaceForCase,type GeneticsDiscussionTurn} from './genetics-case-handoff.ts';
import {guidelineCaseReference,validGuidelineDraft,type GuidelineDraft,type GuidelineResult,type GuidelineCaseReport} from './guideline-case-return.ts';
import {readVaultCases,readVaultCaseById,writeVaultCase,insertVaultCaseIfAbsent} from './local-vault.ts';
import {clinicalReportText} from "./clinical-report.ts";
import{materialRoute,materialKey}from'./material-routing.ts';
import {CURRENT_MEDICATIONS_HEADING} from './drug-interaction-rules.ts';
import {studyReportsText} from './study-report.ts';
import type { CaseFile, CaseResult } from './conductor';
import { ecgEvidenceText, radiologyEvidenceText, type RadiologyModuleReport } from './module-evidence.ts';
export type Event = { reference?:Omit<Reference,'abstract'>; moduleResult?:{module:'ecg'|'images'|'ultrasound'|'sonopus';sources:Array<{key:string;name:string}>}; id: string; at: string; kind: 'note' | 'decision' | 'question'; text: string; editedAt?:string; revisions?:Array<{at:string;text:string}> };
type VisualEvidence = { key: string; readings: NonNullable<CaseResult['visualReadings']>; items?: Array<{fileKey:string; reading:NonNullable<CaseResult['visualReadings']>[number]}> };
export type AnalysisKind = 'question' | 'analysis' | 'management' | 'council' | 'summary';
export type Analysis = {focusAnalysisIds?:string[]; approvedText?:string;execution?:'discussion'|'materials'|'analysis';materialVersions?:import('./case-turn.ts').MaterialVersions; observationSnapshot?:Array<{id:string;text:string;editedAt?:string}>; requestOptionsKey?: string; question?:string; kind?:AnalysisKind; clinicalContext?:string; newFacts?:string; dynamics?:{startedAt:string;files:string[]}; reusedSources?:string[]; inputSignature?: string; materialsKey?: string; visualEvidence?: VisualEvidence; id: string; at: string; context: string; result: CaseResult };
export type ClinicalCase = {
  discussionFocus?:string[];
  speechReceipts?:Array<{id:string;at:string;model:string;costUsd:number|null}>;
  analysisModel?:'haiku'|'sonnet'|'opus';
  hubExternalResults?:import('../packages/intelligence-hub/external-result.ts').HubExternalResult[];
  hubImports?:import('../packages/intelligence-hub/types.ts').HubResult[];
  guidelineDraft?:GuidelineDraft;
  guidelineReports?:GuidelineCaseReport[];
  structuredProtocolDrafts?:Record<string,{source:string;document:import('../packages/protocol/document').ProtocolDocument|null;at:string}>;
  geneticsDraft?:import('./genetics-case-handoff').GeneticsWorkspaceDraft;
  stationDraft?:{note:string;imageProfile:import('../packages/medical-images/profiles').ImageProfile};
  workspaceDraft?:{question:string;note:string;decision:string;tab:string};
  moduleReports?:RadiologyModuleReport[];
  deletedAt?:string;
  closedAt?:string;
  decisionDraft?:{analysisId:string;text:string;at:string};
  drugLabels?: import('./drug-labels.ts').DrugLabelSelection[];
  currentMedications?: string;
  protocolScratch?:Partial<Record<'ru'|'en',{source:string;text:string;state?:Record<string,string>;at:string}>>;
  /** Independent drafts: changing a global protocol language must not reuse another language's text. */
  protocolScratchByLocale?:Partial<Record<import('./locale.ts').Locale,{source:string;text:string;state?:Record<string,string>;at:string}>>;
  privatePatient?:{name:string;birthDate:string;identifiers:string;dates:string};
  imageProfile?:import("../packages/medical-images/profiles").ImageProfile;
  id: string; number?: number; title: string; created: string; updated: string;
  protocols?:import("../packages/protocol/document").ProtocolDocument[];
  /** Earlier edited versions of the same native protocol; never treated as the current physician note. */
  protocolRevisions?:Array<{savedAt:string;document:import('../packages/protocol/document').ProtocolDocument}>;
  context: string; question: string; files: CaseFile[]; library?: CaseFile[];
  events: Event[]; analyses: Analysis[]; status: 'active' | 'closed';
};
export function newCase(number?: number): ClinicalCase {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), number, title: '', created: now, updated: now, context: '', question: '', files: [], events: [], analyses: [], status: 'active' };
}
async function reserveNewCase(saved: ClinicalCase[]) {
  const key = 'concilium-case-number';
  function reserve() {
    const largest = saved.reduce((highest, item) => Math.max(highest, item.number ?? (/^\d{1,8}$/.test(item.title.trim()) ? Number(item.title) : 0)), 0);
    const previous = Number(localStorage.getItem(key));
    const number = Math.max(largest, Number.isSafeInteger(previous) && previous >= 0 ? previous : 0) + 1;
    localStorage.setItem(key, String(number));
    return newCase(number);
  }
  const value=await (navigator.locks ? navigator.locks.request(key, reserve) : reserve());
  return value;
}
export async function openNewCase(saved: ClinicalCase[], files: ClinicalCase['files'] = []) {
  const value=await reserveNewCase(saved);value.files=files;await persistCase(value);return value;
}
export function caseTitle(value: ClinicalCase, fallback: string) {
  return value.title.trim() || (value.number ? String(value.number) : fallback);
}
function eventLabel(kind: Event['kind']) {
  return kind === 'decision' ? 'Решение врача' : kind === 'question' ? 'Предыдущий вопрос врача' : 'Динамика';
}

/** Provenance must follow the actual attached bytes, not the filename or a prior analysis. */
const SHA256 = /^[0-9a-f]{64}$/i;
function sourceHash(hash: string | null | undefined): string | null {
  return hash && SHA256.test(hash) ? hash.toLowerCase() : null;
}
function hasSourceHash(value: ClinicalCase, hash: string | null | undefined): boolean {
  const expected = sourceHash(hash);
  return Boolean(expected && value.files.some(file => sourceHash(file.sha256) === expected));
}
function radiologyReportIsCurrent(value: ClinicalCase, report: RadiologyModuleReport): boolean {
  // No filename-only or partially matched multi-file reports may suppress a reread.
  return report.fileKeys.length > 0 && report.fileKeys.every(key => Boolean(sourceHash(key) && hasSourceHash(value, key)));
}
function radiologyContext(value: ClinicalCase): string[] {
  return (value.moduleReports ?? []).map(report => {
    // Legacy unbound reports remain visible with their existing explicit warning.
    if (!report.fileKeys.length) return radiologyEvidenceText(report);
    if (radiologyReportIsCurrent(value, report)) return radiologyEvidenceText(report);
    const sources = report.sources.length ? report.sources.join(', ') : 'неизвестные источники';
    return `Opus Radiology · ${sources} · ${report.at}\nИсторический отчёт: исходные файлы больше не совпадают с прикреплёнными к текущему случаю. Прежнее описание сохранено в истории и экспорте, но не является заключением по новым файлам. Требуется повторный разбор изменённого исследования.`;
  });
}
export function caseContext(value: ClinicalCase): string {
  const recent = value.events.slice().reverse().find(event => event.kind === 'question');
  const question = recent?.text ?? value.question;
  const medications = value.currentMedications?.split(/\r?\n/).map(line => line.trim()).filter(Boolean).join('\n');
  return [question && `Вопрос врача: ${question}`, medications && `${CURRENT_MEDICATIONS_HEADING}\n${medications}`, value.context, recent && value.question ? `Первоначальный вопрос: ${value.question}` : '',
    ...value.events.filter(event => event.id !== recent?.id).map(event => `${event.at} — ${eventLabel(event.kind)}: ${event.text}`),...radiologyContext(value)].filter(Boolean).join('\n\n');
}

/** Retrieval terms are local to the open case. Reserve space for each evidence type. */
export function caseLibraryContext(value: ClinicalCase): string {
  const notes = value.events.filter(event => event.kind === 'note' || event.kind === 'decision').slice(-4).reverse();
  const documents = value.files.filter(file => file.text && /\.(pdf|docx|txt|md)$/i.test(file.name)).slice(-3).reverse();
  const reports = (value.moduleReports ?? []).filter(report => radiologyReportIsCurrent(value, report)).slice(0, 2);
  return [
    notes.map(event => event.text.slice(0, 250)).join(' '),
    reports.map(report => report.text.slice(0, 300)).join(' '),
    documents.map(file => file.text!.slice(0, 150)+' '+file.text!.slice(-250)).join(' '),
    value.currentMedications?.slice(0, 250),
    value.context.slice(0, 650),
  ].filter(Boolean).join('\n');
}

export function analysisQuestion(analysis: Analysis): string {
  return analysis.question || analysis.context.match(/^Вопрос врача: ([^\n]+)/)?.[1] || ({management:'Лечебная тактика',council:'Консилиум',summary:'Резюме разбора',question:'Вопрос по случаю',analysis:'Разбор материалов'})[analysis.kind ?? 'analysis'];
}
const imageKey = (file:CaseFile, profile:ClinicalCase['imageProfile']) => JSON.stringify(['medical-image-routing-v1',profile??'auto',file.name,file.sha256,file.imageProfile,file.masks]);
export function newDynamicsFiles(value:ClinicalCase):CaseFile[]{
  const previous=value.analyses.find(analysis=>analysis.result.clinicalDraft==='generated');
  if(!previous)return value.files;
  try{
    const snapshot:unknown=JSON.parse(previous.materialsKey??'null');
    if(Array.isArray(snapshot)&&Array.isArray(snapshot[1])){
      const previousKeys=new Set(snapshot[1].flatMap((item:unknown)=>
        Array.isArray(item)&&typeof item[0]==='string'?[typeof item[1]==='string'&&item[1]?item[1]:item[0]]:[]));
      return value.files.filter(file=>!previousKeys.has(materialKey(file)));
    }
  }catch{/* Older results may lack a complete material snapshot. */}
  const names=new Set([...previous.result.ledger.map(item=>item.source),...previous.reusedSources??[]]);
  return value.files.filter(file=>!names.has(file.name));
}
export function caseAnalysisInput(value: ClinicalCase, rereadImages = false, automaticModules = false) {
  value={...value,files:value.files.filter(f=>f.includeInAnalysis!==false),library:value.library?.filter(f=>f.includeInAnalysis!==false)};
  const moduleHandled=(file:CaseFile)=>!rereadImages&&(value.moduleReports??[]).some(report=>radiologyReportIsCurrent(value, report) && Boolean(sourceHash(file.sha256) && report.fileKeys.some(key=>sourceHash(key)===sourceHash(file.sha256))));
  // Case orchestration reuses the same local DICOM decoder and image readers
  // as independent instruments. Raw bytes still pass through exact-copy privacy
  // preparation before any external request; unsupported files are not inferred.
  const images = value.files.filter(file => !file.frames?.length&&!moduleHandled(file)&&
    ((file.image&&!file.text&&(automaticModules||materialRoute(file)!=='radiology'))||
     (automaticModules&&/\.(dcm|dicom|tiff?)$/i.test(file.name)&&Boolean(file.binary))));
  const key = JSON.stringify(['medical-image-routing-v1',value.imageProfile ?? 'auto', images.map(file => [file.name, file.sha256, file.imageProfile, file.masks])]);
  const materialsKey = JSON.stringify([value.imageProfile ?? 'auto', ...[value.files,value.library??[]].map(files=>files.map(file=>[file.name,file.sha256,file.imageProfile,file.masks,file.intakeNote]))]);
  const cached = new Map<CaseFile,NonNullable<CaseResult['visualReadings']>[number]>();
  if(!rereadImages)for(const file of images){
    if(!file.sha256)continue;
    for(const analysis of value.analyses){
      const evidence=analysis.visualEvidence;
      const item=evidence?.items?.find(item=>item.fileKey===imageKey(file,value.imageProfile));
      const legacy=evidence?.key===key&&evidence.readings.length===images.length?evidence.readings[images.indexOf(file)]:undefined;
      const reading=item?.reading??legacy;
      if(reading?.status==='read'){cached.set(file,reading);break;}
    }
  }
  const pending=images.filter(file=>!cached.has(file));
  const visualContext=[...cached.values()].map(reading=>`${reading.source}: ${reading.reading}\n${reading.limitations?.join('; ')??''}`).join('\n\n');
  // Preserve the whole question/answer sequence across changed materials, in chronological order.
  const discussion=value.analyses.slice().reverse().map((analysis,index)=>[
    `Discussion ${index+1} — ${analysisQuestion(analysis)}`,
    analysis.result.clinicalDraft==='generated'
      ? analysis.result.draft.summary
      : `Prior step INCOMPLETE — no validated clinical synthesis was received. Available provisional module observations and failure context follow; do not treat these as a completed assessment:\n${analysis.result.draft.summary.slice(0,2500) || '(no partial text preserved)'}`,
    analysis===value.analyses.find(item=>item.result.clinicalDraft==='generated'&&item.result.draft.report)&&analysis.result.draft.report?clinicalReportText(analysis.result.draft.report):'',
    analysis.result.ecgEvidence
      ? hasSourceHash(value, analysis.result.ecgEvidence.sha256)
        ? 'ECGFounder — ранее сохранённое техническое измерение по неизменённому файлу, в текущем проходе не повторено:\n'+ecgEvidenceText(analysis.result.ecgEvidence)
        : `ECGFounder · ${analysis.result.ecgEvidence.source} — исторический результат, не подтверждённый текущим SHA-256. Прежние классы и измерения НЕ относятся к новому файлу; при необходимости выполните повторный анализ. Полные результаты остались в истории случая.`
      : '',
    ...analysis.result.voices.filter(voice=>voice.status==='done').map(voice=>`${voice.id}: ${voice.text}`),
    ...(analysis.result.voices.some(voice=>voice.status!=='done')
      ? [`Earlier consilium INCOMPLETE: ${analysis.result.voices.filter(voice=>voice.status!=='done').map(voice=>voice.id).join(', ')} were not assessed. Their silence is not agreement and must not be reconstructed as a clinical opinion.`]
      : []),
  ].filter(Boolean).join('\n')).join('\n\n');
  const sent=value.files.filter(file=>!cached.has(file)&&!moduleHandled(file)&&(automaticModules||materialRoute(file)!=='radiology')).map(file=>({...file,...(file.sha256&&!file.clientId?{clientId:`${file.sha256.slice(0,8)}-${file.sha256.slice(8,12)}-${file.sha256.slice(12,16)}-${file.sha256.slice(16,20)}-${file.sha256.slice(20,32)}`}:{})}));
  const pendingRadiology=automaticModules?[]:value.files.filter(file=>materialRoute(file)==='radiology'&&!moduleHandled(file));
  const pendingImagingNotice=pendingRadiology.length
    ? `IMAGING NOT ASSESSED BY RADIOLOGY: ${pendingRadiology.length} file(s): ${pendingRadiology.slice(0,8).map(file=>file.name).join(', ')}${pendingRadiology.length>8?' (and others)':''}. No completed source-bound Radiology report is available for these materials. Continue clinical reasoning using separately documented observations, ECG, laboratory data and history, but do NOT infer image findings, normality, measurements or detector output. Clearly identify that imaging has not been assessed; the physician may open the existing Radiology module separately.`
    : '';
  return {
    text:[caseContext(value),pendingImagingNotice,visualContext&&`CACHED PRIOR IMAGE INTERPRETATIONS — these unchanged images were read in an earlier step and deliberately are not uploaded again. The current processing ledger covers only NEW uploads; absence from it does not mean these earlier readings were lost or failed. They remain provisional model interpretations, not verified measurements. Reassess their clinical meaning against new data, mention actual contradictions once, and do not repeat their full descriptions.\n${visualContext}\n${studyReportsText(value.analyses.flatMap(analysis=>analysis.result.draft.studyReports??[]).filter((report,index,all)=>[...cached.values()].some(reading=>reading.source===report.source)&&all.findIndex(other=>JSON.stringify(other)===JSON.stringify(report))===index))}`,
      ...images.filter(file=>file.intakeNote).map(file=>`Current physician-supplied image measurements:\n${file.intakeNote}`),
      discussion&&`PRIOR DISCUSSION — unsigned model proposals, not new patient facts. Continue from these questions, answers and disagreements; do not repeat unchanged sections.\n${discussion}`].filter(Boolean).join('\n\n'),
    pendingModules:pendingRadiology,files:sent,materialsKey,reusedSources:[...cached.values()].map(reading=>reading.source),
    reusedStudyReports:value.analyses.flatMap(analysis=>analysis.result.draft.studyReports??[]).filter((report,index,all)=>[...cached.values()].some(reading=>reading.source===report.source)&&all.findIndex(other=>JSON.stringify(other)===JSON.stringify(report))===index),
    visualEvidence:(readings:CaseResult['visualReadings']):VisualEvidence|undefined=>{
      const items=[...cached].map(([file,reading])=>({fileKey:imageKey(file,value.imageProfile),reading}));
      pending.forEach((file,index)=>{
        const id=file.clientId??(file.sha256?.length===64?`${file.sha256.slice(0,8)}-${file.sha256.slice(8,12)}-${file.sha256.slice(12,16)}-${file.sha256.slice(16,20)}-${file.sha256.slice(20,32)}`:undefined);
        // Failed/excluded images must not shift another file's cached reading.
        const matches=readings?.filter(item=>id
          ? item.source.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0].toLowerCase()===id.toLowerCase()
          : item.source===file.name&&pending.filter(other=>other.name===file.name).length===1)??[];
        const reading=matches.length===1?matches[0]:
          !automaticModules&&readings?.length===pending.length?readings[index]:undefined;
        if(file.sha256&&reading?.status==='read')items.push({fileKey:imageKey(file,value.imageProfile),reading});
      });
      return items.length?{key,items,readings:items.map(item=>item.reading)}:undefined;
    },
  };
}
export function decisionDraftFrom(analysis:Analysis):string{
 const report=analysis.result.draft.report;
 return ['Проект решения · требует проверки и редактирования врачом',analysis.result.draft.summary,
   report?.tactics?.nextStep&&`Следующее действие: ${report.tactics.nextStep}`,
   ...(report?.management??[]).map(option=>[option.option,option.conditions.length?`Условия: ${option.conditions.join('; ')}`:'',option.safetyChecks.length?`Проверить: ${option.safetyChecks.join('; ')}`:''].filter(Boolean).join('\n')),
   report?.tactics?.reassess&&`Контроль: ${report.tactics.reassess}`,report?.tactics?.escalate&&`Изменить тактику: ${report.tactics.escalate}`,
   report?.questions.length?'Уточнить перед решением:\n'+report.questions.map(text=>'• '+text).join('\n'):'',
   report?.limitations.length?'Ограничения:\n'+report.limitations.map(text=>'• '+text).join('\n'):'',
 ].filter(Boolean).join('\n\n');
}
export async function readCases(includeDeleted=false): Promise<ClinicalCase[]> {return (await readVaultCases()).filter(value=>includeDeleted||!value.deletedAt).sort((a,b)=>b.updated.localeCompare(a.updated));}
// All local writes to one case share a queue: the latest clinical result must
// not be overwritten by an earlier autosave of an outdated React snapshot.
const writes=new Map<string,Promise<unknown>>();
async function serialCaseWrite<T>(id:string,writer:()=>Promise<T>):Promise<T>{
 const previous=writes.get(id)??Promise.resolve();
 const next=previous.catch(()=>{}).then(async()=>{
  if(typeof navigator!=='undefined'&&navigator.locks)return await navigator.locks.request('concilium-case-write:'+id,writer);
  return await writer();
 });
 writes.set(id,next);
 try{return await next;}finally{if(writes.get(id)===next)writes.delete(id);}
}
export async function attachCaseLibraryPages(caseId:string,files:readonly CaseFile[]):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');
  const library=new Map((current.library??[]).map(file=>[file.sha256??file.name,file]));
  for(const file of files)if(file.librarySource&&file.sha256)library.set(file.sha256,file);
  if(library.size>400)throw Error('case_library_capacity');
  const updated={...current,updated:new Date().toISOString(),library:[...library.values()]};
  await writeVaultCase(updated);
  return updated;
 });
}
export type CaseReferenceEntry={id:string;text:string;file?:CaseFile;reference?:Reference};
/** Commit a selected batch once; validation/capacity failures never leave a partial source set. */
export async function attachCaseReferences(caseId:string,entries:readonly CaseReferenceEntry[]):Promise<ClinicalCase>{
 if(!entries.length||entries.length>32||entries.some(entry=>!entry.id||entry.id.length>200||!entry.text.trim()||entry.text.length>100000||entry.reference&&!validReference(entry.reference)))throw Error('invalid_reference_batch');
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');
  const library=new Map((current.library??[]).map(item=>[item.sha256??item.name,item])),events=[...current.events];
  for(const {id,text,file,reference} of entries){
   if(file?.sha256&&file.referenceSource&&file.text?.trim()){
    const previous=library.get(file.sha256);library.set(file.sha256,{...file,...(previous?.includeInAnalysis!==undefined?{includeInAnalysis:previous.includeInAnalysis}:{})});
   }
   if(!events.some(event=>event.id===id)){
    const normalized=reference&&validReference(reference);let metadata:Omit<Reference,'abstract'>|undefined;
    if(normalized){const {abstract:_,...rest}=normalized;metadata=rest;}
    events.push({id,at:new Date().toISOString(),kind:'note',text,...(metadata?{reference:metadata}:{})});
   }
  }
  if(library.size>400||events.length>3000)throw Error('case_library_capacity');
  const updated={...current,updated:new Date().toISOString(),library:[...library.values()],events};
  await writeVaultCase(updated);return updated;
 });
}
/** Backwards-compatible single source route uses the same atomic writer. */
export async function attachCaseReference(caseId:string,id:string,text:string,file?:CaseFile):Promise<ClinicalCase>{return attachCaseReferences(caseId,[{id,text,file}]);}
export async function attachCaseDrugLabels(caseId:string,labels:import('./drug-labels.ts').DrugLabelSelection[]):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');
  const merged=[...new Map([...(current.drugLabels??[]),...labels].map(label=>[label.setId,label])).values()];
  if(!validDrugSelections(merged))throw Error('case_drug_label_capacity');
  const updated={...current,updated:new Date().toISOString(),drugLabels:merged};
  await writeVaultCase(updated);
  return updated;
 });
}
export async function persistCaseToolNote(caseId:string,id:string,text:string):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('Случай недоступен или завершён. Выберите активный случай.');
  if(current.events.some(event=>event.id===id))return current;
  const at=new Date().toISOString();
  const updated:ClinicalCase={...current,updated:current.updated>at?current.updated:at,events:[...current.events,{id,at,kind:'note',text}]};
  await writeVaultCase(updated);
  return updated;
 });
}
/** Hub results and their original file are committed together to the captured source case. */
export async function persistCaseHubImport(result:import('../packages/intelligence-hub/types.ts').HubResult,sourceText:string,note:string):Promise<ClinicalCase>{
 if(!result.caseId)throw Error('case_not_active');
 const caseId=result.caseId;
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');
  const {mergeHubImport}=await import('./hub-integration.ts');
  const updated=await mergeHubImport(current,result,sourceText,note);
  if(updated!==current)await writeVaultCase(updated);
  return updated;
 });
}
export async function persistCaseHubExternalResult(result:import('../packages/intelligence-hub/external-result.ts').HubExternalResult,note:string):Promise<ClinicalCase>{
 const {validateHubExternalResult,verifyHubExternalFiles}=await import('../packages/intelligence-hub/external-result.ts');
 const validated=validateHubExternalResult(result);
 if(!validated.caseId)throw Error('case_not_active');
 await verifyHubExternalFiles(validated);
 const caseId=validated.caseId;
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');
  const previous=current.hubExternalResults??[],same=previous.find(r=>r.id===validated.id);
  if(same){if(JSON.stringify(same)!==JSON.stringify(validated))throw Error('hub_result_conflict');return current;}
  if(previous.length>=30)throw Error('hub_result_capacity');
  const originals=new Map([...previous.flatMap(record=>record.files),...validated.files].map(file=>[file.sha256,file.bytes??0]));
  if([...originals.values()].reduce((sum,bytes)=>sum+bytes,0)>24*1024*1024)throw Error('hub_result_capacity');
  const files=new Map(current.files.map(file=>[file.sha256??file.name,file]));
  for(const file of validated.files)if(!files.has(file.sha256!))files.set(file.sha256!,file);
  const at=new Date().toISOString();
  const updated:ClinicalCase={...current,updated:current.updated>at?current.updated:at,files:[...files.values()],hubExternalResults:[...previous,validated],events:[...current.events,{id:'hub-external-'+validated.id,at,kind:'note',text:note}]};
  await writeVaultCase(updated);return updated;
 });
}
export async function persistCase(value:ClinicalCase,remove=false,lifecycle=false):Promise<void>{
 return serialCaseWrite(value.id,async()=>{
  const latest=await readVaultCaseById(value.id);
  // Late module returns and old tabs must never resurrect or modify an inactive case.
  if(!remove&&!lifecycle&&latest&&(latest.deletedAt||latest.status==='closed'))throw Error('case_not_active');
  await writeVaultCase(value,remove,lifecycle);
 });
}
/** Append an observation atomically; stale editors cannot overwrite another tab's work. */
export async function persistFollowupObservation(snapshot:ClinicalCase,text:string,id:string):Promise<ClinicalCase>{
 return serialCaseWrite(snapshot.id,async()=>{
  const latest=await readVaultCaseById(snapshot.id);
  if(!latest||latest.deletedAt||latest.status!=='active')throw Error('case_not_active');
  if(latest.events.some(event=>event.id===id))return latest;
  if(caseSignature(latest)!==caseSignature(snapshot))throw Error('case_followup_changed');
  const at=new Date(Math.max(Date.now(),Date.parse(latest.updated)+1)).toISOString();
  const note=text.trim();const editor=latest.workspaceDraft??snapshot.workspaceDraft;
  const next:ClinicalCase={...latest,updated:at,events:note?[...latest.events,{id,at,kind:'note',text:note}]:latest.events,
   workspaceDraft:{question:'',decision:'',tab:'followup',...editor,note:editor?.note.trim()===note?'':editor?.note??''}};
  await writeVaultCase(next);return next;
 });
}
export async function setCaseTrashed(id:string,restore=false):Promise<ClinicalCase>{
 return serialCaseWrite(id,async()=>{
  const value=await readVaultCaseById(id);if(!value)throw Error('case_not_found');
  const next={...value,deletedAt:restore?undefined:new Date().toISOString(),updated:new Date().toISOString()};
  await writeVaultCase(next,false,true);return next;
 });
}
/** A completed answer appends to the freshest case, rather than replacing
 * documents, observations or attachments returned while the model was busy. */
export async function persistCompletedClinicalAnalysis(
 snapshot:ClinicalCase,entry:Analysis,draft:NonNullable<ClinicalCase['workspaceDraft']>,
):Promise<ClinicalCase>{
 return serialCaseWrite(snapshot.id,async()=>{
  const latest=await readVaultCaseById(snapshot.id);
  if(!latest||latest.deletedAt||latest.status==='closed')throw Error('case_not_active');
  if(latest.analyses.some(item=>item.id===entry.id))return latest;
  const existingEvents=new Set(latest.events.map(item=>item.id));
  const submittedEvents=snapshot.events.filter(item=>item.kind!=='decision'&&!existingEvents.has(item.id));
  const events=[...latest.events,...submittedEvents];
  const editor=latest.workspaceDraft;
  const consumedNote=Boolean(editor?.note.trim()&&submittedEvents.some(item=>item.kind==='note'&&item.text===editor.note.trim()));
  const value:ClinicalCase={...latest,
   updated:latest.updated>entry.at?latest.updated:entry.at,
   events,analyses:[entry,...latest.analyses],
   ...(JSON.stringify(latest.discussionFocus??[])===JSON.stringify(snapshot.discussionFocus??[])?{discussionFocus:[]}:{}),
   workspaceDraft:{...draft,
    ...(editor?{note:consumedNote?draft.note:editor.note,decision:editor.decision}:{}),
    // A different question typed in another window must remain unsent.
    ...(editor?.question&&editor.question!==entry.question?{question:editor.question}:{}),
   },
   ...(entry.kind==='summary'&&entry.result.clinicalDraft==='generated'&&(!latest.decisionDraft||latest.decisionDraft.at<=entry.at)
    ?{decisionDraft:{analysisId:entry.id,at:entry.at,text:decisionDraftFrom(entry)}}:{}),
  };
  await writeVaultCase(value);
  return value;
 });
}
/** Structured notes use the same case write queue as native module returns.
 * Only protocol fields change; case facts, analyses and physician decisions survive. */
export async function persistStructuredProtocol(caseId:string,document:import('../packages/protocol/document').ProtocolDocument,draftKey?:string,now=new Date().toISOString()):Promise<ClinicalCase>{
 if(document.edition||!document.id||!document.sections.length||document.sections.every(section=>!section.text.trim()))throw Error('invalid_structured_protocol');
 return serialCaseWrite(caseId,async()=>{
  const value=await readVaultCaseById(caseId);
  if(!value||value.deletedAt||value.status==='closed')throw Error('case_not_active');
  const previous=value.protocols?.find(item=>item.id===document.id);
  if(previous&&(previous.edition||previous.locale!==document.locale||previous.kind!==document.kind))throw Error('protocol_identity_mismatch');
  const drafts={...value.structuredProtocolDrafts};
  if(draftKey)delete drafts[draftKey];
  const changed=previous&&JSON.stringify(previous)!==JSON.stringify(document);
  const updated:ClinicalCase={...value,updated:now,structuredProtocolDrafts:drafts,
   protocols:[document,...(value.protocols??[]).filter(item=>item.id!==document.id)],
   ...(changed?{protocolRevisions:[...(value.protocolRevisions??[]),{savedAt:now,document:previous}]}:{}),
  };
  await writeVaultCase(updated);return updated;
 });
}
/** Drafts are editable work, never approved protocol records. */
export async function persistStructuredProtocolDraft(caseId:string,key:string,draft:NonNullable<ClinicalCase['structuredProtocolDrafts']>[string]):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const value=await readVaultCaseById(caseId);
  if(!value||value.deletedAt||value.status==='closed')throw Error('case_not_active');
  const updated={...value,updated:value.updated>draft.at?value.updated:draft.at,structuredProtocolDrafts:{...value.structuredProtocolDrafts,[key]:draft}};
  await writeVaultCase(updated);return updated;
 });
}
/** Genetic results and drafts share the case write queue with other modules. */
export async function createCaseFromGenetics(files:readonly CaseFile[],turn?:GeneticsDiscussionTurn):Promise<ClinicalCase>{
 const seed=await reserveNewCase(await readCases());
 const value=mergeGeneticsIntoCase(seed,files,turn);
 await persistCase(value);
 return value;
}
export async function persistGeneticsResult(caseId:string,files:readonly CaseFile[],turn?:GeneticsDiscussionTurn):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt)throw Error('Случай не найден.');
  const updated=mergeGeneticsIntoCase(current,files,turn);
  if(updated!==current)await writeVaultCase(updated);
  return updated;
 });
}
export async function persistGeneticsDraft(caseId:string,draft:import('./genetics-case-handoff').GeneticsWorkspaceDraft):Promise<ClinicalCase>{
 if(draft.discussion.some(turn=>turn.caseId&&turn.caseId!==caseId))throw Error('genetics_draft_case_mismatch');
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt)throw Error('case_not_active');
  if(JSON.stringify(geneticsWorkspaceForCase(current))===JSON.stringify(draft))return current;
  if(current.status==='closed')throw Error('case_not_active');
  const updated={...current,updated:new Date().toISOString(),geneticsDraft:draft};
  await writeVaultCase(updated);return updated;
 });
}
/** Keep unfinished guidance separate from approved notes and clinical observations. */
export async function persistGuidelineDraft(caseId:string,draft:GuidelineDraft):Promise<ClinicalCase>{
 if(!validGuidelineDraft(draft,caseId))throw Error('guideline_draft_case_mismatch');
 const snapshot=structuredClone(draft);
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt)throw Error('case_not_active');
  if(JSON.stringify(current.guidelineDraft)===JSON.stringify(snapshot))return current;
  if(current.status==='closed')throw Error('case_not_active');
  const now=new Date().toISOString();
  const updated={...current,updated:current.updated>now?current.updated:now,guidelineDraft:snapshot};
  await writeVaultCase(updated);return updated;
 });
}
/** Explicit save adds a reference, never a diagnosis/decision, using the latest case. */
export async function persistGuidelineResult(caseId:string,result:GuidelineResult):Promise<ClinicalCase>{
 const snapshot=structuredClone(result);
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status==='closed')throw Error('case_not_active');
  const {report,file}=await guidelineCaseReference(snapshot,caseId);
  const reports=current.guidelineReports??[],existing=reports.some(item=>item.id===report.id);
  // Earlier edits remain historical; do not submit contradicting revisions of
  // the same response as simultaneous active reference material.
  const earlier=new Set(reports.filter(item=>item.result.id===snapshot.id&&item.referenceSha256!==file.sha256).map(item=>item.referenceSha256));
  const library=(current.library??[]).filter(item=>!earlier.has(item.sha256??''));
  const hasReference=library.some(item=>item.sha256===file.sha256&&item.text===file.text);
  if(existing&&hasReference&&library.length===(current.library?.length??0))return current;
  if(!existing&&reports.length>=400||!hasReference&&library.length>=400)throw Error('guideline_case_capacity');
  const now=new Date().toISOString();
  const updated:ClinicalCase={...current,updated:current.updated>now?current.updated:now,
   guidelineReports:existing?reports:[report,...reports],
   library:[...library.filter(item=>item.sha256!==file.sha256),file]};
  await writeVaultCase(updated);return updated;
 });
}
/** A standalone guidance result can start a case without inventing patient facts. */
export async function createCaseFromGuideline(draft:GuidelineDraft):Promise<ClinicalCase>{
 if(!validGuidelineDraft(draft)||!draft.result)throw Error('guideline_standalone_result_required');
 const value=newCase(),result={...structuredClone(draft.result),caseId:value.id};
 const {report,file}=await guidelineCaseReference(result,value.id);
 const created:ClinicalCase={...value,title:result.topic,guidelineReports:[report],library:[file],guidelineDraft:{...structuredClone(draft),result}};
 await insertVaultCaseIfAbsent(created);return created;
}
/** Autosave snapshots can complete after newer analysis/attachment writes.
 * Never allow an older snapshot to overwrite newer physician work.
 * This preserves all current in-memory fields, unlike an editor-only patch.
 */
export async function persistCaseAutosave(value:ClinicalCase):Promise<boolean>{
 return serialCaseWrite(value.id,async()=>{
  const latest=await readVaultCaseById(value.id);
  if(!latest||latest.deletedAt||latest.status==='closed')return false;
  if(latest.updated>value.updated)return false;
  // Date.now() can collide in a single millisecond. A newer analysis/event/file
  // must still win if timestamps are identical.
  if(latest.updated===value.updated&&(
    caseSignature(latest)!==caseSignature(value)||
    latest.title!==value.title||
    latest.status!==value.status||
    JSON.stringify(latest.protocols)!==JSON.stringify(value.protocols)||
    JSON.stringify(latest.speechReceipts)!==JSON.stringify(value.speechReceipts)||
    JSON.stringify(latest.protocolRevisions)!==JSON.stringify(value.protocolRevisions)||
    JSON.stringify(latest.structuredProtocolDrafts)!==JSON.stringify(value.structuredProtocolDrafts)||
    JSON.stringify(latest.geneticsDraft)!==JSON.stringify(value.geneticsDraft)||
    JSON.stringify(latest.guidelineDraft)!==JSON.stringify(value.guidelineDraft)||
    JSON.stringify(latest.guidelineReports)!==JSON.stringify(value.guidelineReports)||
    latest.analyses.length>value.analyses.length||
    latest.events.length>value.events.length||
    latest.files.length>value.files.length||
    (latest.moduleReports?.length??0)>(value.moduleReports?.length??0)
  ))return false;
  await writeVaultCase(value);
  return true;
 });
}
/** Patch ONLY the editor, never analyses, files, or physician decisions.
 * expectedUpdated rejects an old snapshot after a new clinical result or attachment.
 */
export async function persistCaseDraft(
 id:string,
 draft:NonNullable<ClinicalCase['workspaceDraft']>,
 expectedUpdated?:string,
):Promise<boolean>{
 return serialCaseWrite(id,async()=>{
  const current=await readVaultCaseById(id);
  if(!current||current.deletedAt||current.status==='closed')return false;
  if(expectedUpdated!==undefined&&current.updated!==expectedUpdated)return false;
  await writeVaultCase({...current,workspaceDraft:draft});
  return true;
 });
}
/** C11: attach source-provenance material without replacing newer clinical observations.
 * Only SHA-256 bound originals can be saved through this route.
 */
export async function persistRadiologyMaterials(caseId:string,materials:import('./conductor').CaseFile[],now=new Date().toISOString()):Promise<ClinicalCase>{
 if(!materials.every(item=>typeof item.sha256==='string'&&SHA256.test(item.sha256)&&item.processingModule==='radiology'))
  throw Error('Не удалось проверить исходные материалы по SHA-256. Сохранение отменено.');
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt)throw Error('Случай не найден. Материалы не сохранены.');
  if(current.status==='closed')throw Error('Верните случай в работу перед добавлением материалов.');
  const existing=new Set(current.files.map(file=>sourceHash(file.sha256)).filter(Boolean));
  const unique=materials.filter(file=>{const key=sourceHash(file.sha256);if(!key||existing.has(key))return false;existing.add(key);return true;});
  if(!unique.length)return current;
  const updated:ClinicalCase={...current,updated:now,files:[...current.files,...unique]};
  await writeVaultCase(updated);
  return updated;
 });
}
/** Coordinator commits into the latest case; a changed source or closed case cannot receive a stale result. */
export async function persistCopilotAnalysis(caseId:string,expectedSignature:string,entry:Analysis):Promise<ClinicalCase>{
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt||current.status==='closed')throw Error('Случай недоступен для сохранения.');
  if(caseSignature(current)!==expectedSignature)throw Error('Данные случая изменились. Полученный ответ требует отдельной проверки.');
  if(current.analyses.some(value=>value.id===entry.id))return current;
  const value={...current,updated:entry.at,analyses:[entry,...current.analyses]};
  await writeVaultCase(value);return value;
 });
}
/** Create the image-first case in one vault write: originals and report travel together. */
export async function createRadiologyCase(materials:CaseFile[],report?:{text:string;fileKeys:string[];sources:string[]}):Promise<ClinicalCase>{
 if(!materials.every(item=>typeof item.sha256==='string'&&SHA256.test(item.sha256)&&item.processingModule==='radiology'))
  throw Error('Не удалось проверить исходные материалы. Случай не создан.');
 if(!materials.length&&!report?.text.trim())throw Error('Сначала загрузите снимок или подготовьте описание.');
 if(report&&(!report.text.trim()||report.text.length>100000||report.fileKeys.length>2000||report.sources.length>2000||
  report.fileKeys.some(key=>!SHA256.test(key))||report.sources.some(name=>typeof name!=='string'||name.length>1000)))
  throw Error('Не удалось сохранить описание и его исходные материалы.');
 const seen=new Set<string>(),files=materials.filter(file=>{const key=sourceHash(file.sha256)!;if(seen.has(key))return false;seen.add(key);return true;});
 const value=await reserveNewCase(await readCases());
 value.files=files;
 if(report){
  const keys=[...new Set(report.fileKeys.map(key=>key.toLowerCase()))].sort();
  value.moduleReports=[{id:crypto.randomUUID(),module:'radiology',fileKeys:keys.every(key=>seen.has(key))?keys:[],
   sources:[...new Set(report.sources)],text:report.text.trim(),at:value.created,status:'reported',coverage:'not_verified'}];
 }
 await persistCase(value);return value;
}
/** C11: radiology report is an UNSIGNED module draft, not proof that every slice was examined.
 * Never guess its source from filenames or from unrelated studies in the selected case.
 */
export async function persistRadiologyReport(
 caseId:string,report:{text:string;fileKeys:string[];sources:string[]},now=new Date().toISOString()
):Promise<ClinicalCase>{
 const text=report.text.trim();
 if(!text||text.length>100000)throw Error('Пустое или слишком длинное описание нельзя сохранить.');
 if(report.fileKeys.length>2000||report.sources.length>2000||
    report.fileKeys.some(key=>!SHA256.test(key))||
    report.sources.some(name=>typeof name!=='string'||name.length>1000))
  throw Error('Некорректная привязка к исходным материалам. Описание не сохранено.');
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);
  if(!current||current.deletedAt)throw Error('Случай не найден. Описание осталось в Radiology.');
  if(current.status==='closed')throw Error('Случай завершён. Верните его в работу перед сохранением описания.');
  const keys=[...new Set(report.fileKeys.map(key=>key.toLowerCase()))].sort();
  const attached=new Set(current.files.map(file=>sourceHash(file.sha256)).filter(Boolean));
  // All or nothing: partially matched series cannot be called a bound examination.
  const fileKeys=keys.every(key=>attached.has(key))?keys:[];
  const sources=[...new Set(report.sources)];
  const old=(current.moduleReports??[]).find(item=>item.text===text
   &&JSON.stringify([...item.fileKeys].sort())===JSON.stringify(fileKeys)
   &&JSON.stringify(item.sources)===JSON.stringify(sources));
  if(old)return current;
  const value:import('./module-evidence.ts').RadiologyModuleReport={
   id:crypto.randomUUID(),module:'radiology',fileKeys,sources,text,at:now,status:'reported',coverage:'not_verified'
  };
  const updated:ClinicalCase={...current,updated:now,moduleReports:[value,...(current.moduleReports??[])]};
  await writeVaultCase(updated);
  return updated;
 });
}

/** C11: complete an iframe handoff against the latest persisted case, not a stale React snapshot.
 * The per-case write queue serializes this with local autosave and other case writes.
 */
export async function persistNativeProtocol(
 caseId:string,
 document:import('../packages/protocol/document').ProtocolDocument,
 edition:'ru'|'en',
 locale:import('./locale.ts').Locale,
 now=new Date().toISOString(),
 expectedSignature?:string,
):Promise<ClinicalCase>{
 if(document.locale!==locale || (edition==='ru'&&document.edition!=='ru') ||
   (edition==='en'&&document.edition!=='global') ||
   (edition==='ru'&&locale!=='ru') || (edition==='en'&&locale==='ru'))
  throw Error('Язык или версия возвращённого протокола не совпадают с выбранным режимом. Ничего не сохранено.');
 if(!document.id||!document.sections.length||document.sections.every(section=>!section.text.trim()))
  throw Error('Пустой или неподтверждённый протокол не сохранён.');
 return serialCaseWrite(caseId,async()=>{
  const value=await readVaultCaseById(caseId);
  if(!value||value.deletedAt)throw Error('Случай не найден или удалён. Протокол остался в отдельном модуле.');
  if(value.status==='closed')throw Error('Случай завершён. Верните его в работу перед сохранением протокола.');
  if(expectedSignature!==undefined&&(caseSignature(value)!==expectedSignature||value.analyses[0]?.id!==document.sourceAnalysisId||value.analyses[0]?.inputSignature!==expectedSignature))throw Error('Данные случая изменились. Задача остановлена.');
  const previous=(value.protocols??[]).find(item=>item.id===document.id);
  const comparable=(item:typeof document)=>JSON.stringify([item.edition,item.format,item.locale,item.sourceSnapshot,item.ambientSource,item.sections,item.nativeState]);
  if(previous&&comparable(previous)===comparable(document))return value;
  const updated:ClinicalCase={
   ...value,updated:now,
   protocols:[document,...(value.protocols??[]).filter(item=>item.id!==document.id)],
   protocolScratch:{...value.protocolScratch,[edition]:undefined},
   protocolScratchByLocale:{...value.protocolScratchByLocale,[locale]:undefined},
   ...(previous?{protocolRevisions:[...(value.protocolRevisions??[]),{savedAt:now,document:previous}]}:{}),
  };
  await writeVaultCase(updated);
  return updated;
 });
}
/** Preserve separate unsigned AI-role opinions and explicit missing votes in portable text exports.
 * The synthesis is not evidence that absent roles agreed with it.
 */
function exportCouncilVoices(voices:CaseResult['voices']):string {
  if(!voices?.length)return '';
  return ['### AI-роли консилиума · предварительные мнения, не независимые врачи и не решение врача',
    ...voices.map(voice=>{
      const perspective=voice.clinicalPerspective?` · AI-перспектива: ${voice.clinicalPerspective}`:'';
      const label=`Роль ${voice.id}${perspective}`;
      return voice.status==='done'&&voice.text?.trim()
        ? `${label} · модель: ${voice.model??'не указана'} · неподписанное мнение:\n${voice.text}`
        : `${label} · НЕ ОЦЕНЕНО: ответ роли отсутствует, нельзя считать его согласием.`;
    })
  ].join('\n\n');
}

export function exportCase(value: ClinicalCase): string {
  const editor=value.workspaceDraft;
  const unfinished=[
    editor?.question?.trim()&&`Вопрос врача, не отправлен в завершённый разбор: ${editor.question.trim()}`,
    editor?.note?.trim()&&`Наблюдения в редакторе, ещё не утверждены: ${editor.note.trim()}`,
    editor?.decision?.trim()&&`Проект решения врача, НЕ подписан: ${editor.decision.trim()}`,
  ].filter(Boolean);
  return [ `# ${caseTitle(value,'Клинический случай')}`, `ID: ${value.id}`, `Статус: ${value.status}`, value.context,
    `Вопрос: ${value.question}`,
    ...(unfinished.length?['\n## Незавершённый редактор врача · не является заключением',...unfinished]:[]),
    '\n## Профильные исследования',...(value.moduleReports??[]).map(radiologyEvidenceText),'\n## Материалы', ...value.files.map(f => `${f.name} (${f.bytes ?? 0} байт)`),
    ...(value.protocols??[]).map(p=>'\n## Протокол · черновик\n'+p.sections.map(s=>s.title+'\n'+s.text).join('\n\n')),
    ...(value.protocolRevisions??[]).map(r=>'\n## Предыдущая редакция протокола · '+r.savedAt+'\n'+r.document.sections.map(s=>s.title+'\n'+s.text).join('\n\n')),
    ...Object.values(value.structuredProtocolDrafts??{}).map(draft=>'\n## Незавершённый протокол · не является утверждённым документом\n'+[draft.source,...(draft.document?.sections.map(part=>part.title+'\n'+part.text)??[])].join('\n\n')),
    ...(value.geneticsDraft?['\n## Незавершённая генетическая консультация · не является заключением',value.geneticsDraft.context,value.geneticsDraft.question,...value.geneticsDraft.files.map(file=>file.name),...value.geneticsDraft.discussion.map(turn=>turn.question+'\n'+turn.result.draft.summary)]:[]),
    ...(value.guidelineReports??[]).map(item=>'\n## Подборка рекомендаций · справочный материал, не назначение · '+((value.library??[]).some(file=>file.sha256===item.referenceSha256)?'для следующего разбора':'история; не используется в следующем разборе')+'\n'+item.result.topic+'\n'+item.result.text),
    ...(value.guidelineDraft?['\n## Незавершённый поиск рекомендаций\n'+value.guidelineDraft.query,value.guidelineDraft.result?.text??'']:[]),
    '\n## Хронология', ...value.events.map(e => [`${e.at} • ${eventLabel(e.kind)}\n${e.text}`, ...(e.revisions??[]).map(revision=>`Предыдущая редакция, сохранена при исправлении ${revision.at}: ${revision.text}`)].join('\n')),
    ...value.analyses.map(a => `\n## ${analysisQuestion(a)} · ${a.at} — черновик\n${a.result.draft.summary}\n${a.result.ecgEvidence?ecgEvidenceText(a.result.ecgEvidence):''}\n${studyReportsText(a.result.draft.studyReports??[])}\n${a.result.draft.report?clinicalReportText(a.result.draft.report):""}\n${a.result.draft.statements.map(s => `• ${s.text} [${s.source || 'Без подтверждённого источника'}]`).join('\n')}\n${exportCouncilVoices(a.result.voices)}\nИсточники:\n${a.result.citations.map(c => `${c.title} ${c.url || ''}`).join('\n')}\nНе оценено: ${a.result.unassessed.join(', ') || 'см. журнал обработки'}`),
  ].join('\n\n');
}

export function caseSignature(value:ClinicalCase):string{return JSON.stringify({context:value.context,question:value.question,imageProfile:value.imageProfile,files:value.files.map(f=>[f.name,f.sha256,f.imageProfile,f.masks,f.intakeNote,f.includeInAnalysis]),library:value.library?.map(f=>[f.name,f.sha256,f.includeInAnalysis]),currentMedications:value.currentMedications,drugLabels:value.drugLabels?.length?value.drugLabels.map(item=>item.setId):undefined,moduleReports:value.moduleReports?.map(r=>[r.id,r.fileKeys,r.text]),followUp:value.events});}

export function protocolSource(value:ClinicalCase):string{const latest=value.analyses[0];
 const prior=latest?.result.clinicalDraft==='unavailable'?value.analyses.find(a=>a.result.clinicalDraft==='generated'):undefined;
 const documents=value.files.filter(f=>f.text && /\.(?:docx|pdf|txt|md)$/i.test(f.name)).map(f=>'Документ случая · '+f.name+'\n'+f.text);
 return [caseContext(value),...documents,prior?'Предыдущая рабочая оценка (проверить по новым данным):\n'+prior.result.draft.summary:'',latest?(latest.result.clinicalDraft==='unavailable'
  ? 'Клинический ответ не завершён; ниже сохранены только предварительные данные и причина сбоя. Нельзя считать это готовым заключением:\n'
  : latest.inputSignature&&latest.inputSignature!==caseSignature(value)
    ? 'Предыдущий предварительный разбор; после него данные случая изменились. Проверить актуальность врачу:\n'
    : 'Предварительный разбор, проверить врачу:\n')+latest.result.draft.summary:'',latest?studyReportsText(latest.result.draft.studyReports??[]):'',latest?.result.draft.report?clinicalReportText(latest.result.draft.report):'',latest?.result.visualReadings?.map(r=>r.reading).join('\n'),latest?.result.unassessed.length?'Не оценено: '+latest.result.unassessed.join(', '):''].filter(Boolean).join('\n\n');}

export function reviseCaseEvent(value:ClinicalCase,id:string,text:string,now=new Date().toISOString()):ClinicalCase{
 if(!text.trim())throw Error('Запись не может быть пустой.');
 if(!value.events.some(event=>event.id===id))throw Error('Запись не найдена.');
 return {...value,updated:now,events:value.events.map(event=>event.id===id?{...event,text:text.trim(),editedAt:now,revisions:[...(event.revisions??[]),{at:now,text:event.text}]}:event)};
}
export function finishClinicalCase(value:ClinicalCase,decision:string,editingId?:string,now=new Date().toISOString()):ClinicalCase{
 if(editingId&&!decision.trim())throw Error('Редактируемое решение не может быть пустым.');
 let next=value;
 if(editingId&&!value.events.some(event=>event.id===editingId&&event.kind==='decision'))throw Error('Для завершения требуется запись решения врача.');
 if(editingId&&decision.trim())next=reviseCaseEvent(value,editingId,decision,now);
 else if(decision.trim())next={...value,events:[...value.events,{id:crypto.randomUUID(),at:now,kind:'decision',text:decision.trim()}]};
 if(!next.events.some(event=>event.kind==='decision'))throw Error('Сначала запишите решение врача или перенесите проект в редактор и проверьте его.');
 return {...next,status:'closed',closedAt:now,updated:now};
}
export function decisionDocument(value:ClinicalCase):string{
 const decision=value.events.slice().reverse().find(event=>event.kind==='decision');
 return [`# Решение врача · ${caseTitle(value,'Клинический случай')}`,`Код случая: ${value.id}`,`Статус: ${value.status==='closed'?'Завершён':'В работе'}`,decision?`Записано: ${decision.at}${decision.editedAt?' · Изменено: '+decision.editedAt:''}\n\n${decision.text}`:'Решение врача ещё не записано.'].join('\n\n');
}

/** Explicit consult transfer: question, unverified replies and original materials stay separate. */
export async function persistConsultationHandoff(caseId:string,question:string,replies:readonly {question:string;text:string;model?:string;sources?:readonly {title:string;url:string|null;year?:string|null}[]}[],files:readonly CaseFile[]){
 const digest=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
 const questionId='consult-question-'+await digest(question);
 const entries=await Promise.all(replies.map(async reply=>({id:'consult-'+await digest(JSON.stringify(reply)),reply})));
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);if(!current||current.status!=='active'||current.deletedAt)throw Error('case_not_active');
  const at=new Date().toISOString();const events=[...current.events];
  if(question&&current.question&&question!==current.question&&!events.some(e=>e.id===questionId))events.push({id:questionId,at,kind:'question',text:question});
  for(const {id,reply}of entries){
   if(!events.some(e=>e.id===id+'-question'))events.push({id:id+'-question',at,kind:'question',text:reply.question});
   if(!events.some(e=>e.id===id))events.push({id,at,kind:'note',text:['Specialist reply · not verified by a physician',reply.model?`Model: ${reply.model}`:'',reply.model==='anthropic/claude-haiku-5.5'?'Training response · Haiku · physician review required':'',reply.text,...(reply.sources??[]).map((source,index)=>`[${index+1}] ${source.title}${source.year?' · '+source.year:''}${source.url?.startsWith('https://')?'\n'+source.url:''}`)].filter(Boolean).join('\n')});
  }
  const materials=new Map(current.files.map(f=>[materialKey(f),f]));for(const f of files)materials.set(materialKey(f),f);
  const updated={...current,question:current.question||question,events,files:[...materials.values()],updated:at};
  await writeVaultCase(updated);return updated;
 });
}

/** Explicit native-tool save, source-bound and idempotent; never overwrites the physician question. */
export async function persistInstrumentResult(caseId:string,input:{module:'ecg'|'images'|'ultrasound'|'sonopus';runId:string;description:string;files:CaseFile[];result?:CaseResult|null;sourceKeys?:string[]}){
 if(!input.description.trim()||input.description.length>100000)throw Error('A reviewed description is required');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([input.runId,input.description,input.files.map(materialKey)])));
 const id='instrument-'+input.module+'-'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 return serialCaseWrite(caseId,async()=>{
  const current=await readVaultCaseById(caseId);if(!current||current.status!=='active'||current.deletedAt)throw Error('case_not_active');
  if(input.sourceKeys?.some(key=>!current.files.some(f=>materialKey(f)===key)))throw Error('Source material changed; reopen the case');
  const previous=current.events.find(e=>e.id===input.runId&&e.moduleResult?.module===input.module);
  if(previous&&previous.text===input.description&&previous.moduleResult!.sources.length===input.files.length&&previous.moduleResult!.sources.every(source=>input.files.some(file=>materialKey(file)===source.key)))return current;
  if(current.events.some(e=>e.id===id))return current;
  const files=[...current.files];for(const file of input.files){const index=files.findIndex(f=>materialKey(f)===materialKey(file)||!f.sha256&&f.name===file.name&&f.text===file.text);if(index<0)files.push(file);else files[index]={...files[index],...file};}
  const at=new Date().toISOString();const event:Event={id,at,kind:'note',text:input.description,moduleResult:{module:input.module,sources:input.files.map(f=>({key:materialKey(f),name:f.name}))}};
  const updated={...current,files,events:[...current.events,event],analyses:input.result?[{id,at,kind:'analysis' as const,question:input.module,context:input.description,result:input.result},...current.analyses]:current.analyses,updated:at};
  await writeVaultCase(updated);return updated;
 });
}

/** Explicit camera-collection import: append to the latest case, preserving newer clinical work. */
export async function persistCameraMaterials(caseId:string,materials:CaseFile[]):Promise<ClinicalCase>{
 if(!materials.length||!materials.every(file=>file.liveCapture?.quality==='video-frame-not-original-study'&&typeof file.sha256==='string'&&SHA256.test(file.sha256)&&file.image?.startsWith('data:image/png;base64,')))throw Error('invalid_camera_materials');
 return serialCaseWrite(caseId,async()=>{const current=await readVaultCaseById(caseId);if(!current||current.deletedAt||current.status!=='active')throw Error('case_not_active');const files=new Map(current.files.map(file=>[materialKey(file),file]));for(const file of materials)if(!files.has(materialKey(file)))files.set(materialKey(file),file);const updated={...current,updated:new Date().toISOString(),files:[...files.values()]};await writeVaultCase(updated);return updated;});
}
/** The reserved collection target cannot overwrite a concurrently created/edited case. */
export async function persistNewCameraCase(value:ClinicalCase):Promise<ClinicalCase>{
 return serialCaseWrite(value.id,async()=>{const latest=await readVaultCaseById(value.id);if(latest){if(latest.status!=='active'||latest.deletedAt)throw Error('case_not_active');return latest;}await writeVaultCase(value);return value;});
}

/** Reserved standalone protocol transfer: an existing case can never be replaced by an old draft. */
export async function persistNewExtendedProtocolCase(value:ClinicalCase):Promise<ClinicalCase>{
 const document=value.protocols?.[0];if(!document?.extensionKind||document.sections.every(section=>!section.text.trim()))throw Error('invalid_extended_protocol');
 return serialCaseWrite(value.id,async()=>{const latest=await readVaultCaseById(value.id);if(latest){if(latest.status!=='active'||latest.deletedAt||!latest.protocols?.some(note=>note.id===document.id))throw Error('case_identity_conflict');return latest;}await writeVaultCase(value);return value;});
}
