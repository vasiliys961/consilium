import {clinicalReportText} from './clinical-report.ts';
import {caseAnalysisInput,type Analysis,type ClinicalCase} from './casebook.ts';
import type {CaseFile} from './conductor.ts';

export type MaterialVersions={files:string[];references:string[]};
const tuple=(file:CaseFile)=>[file.name,file.sha256??null,file.imageProfile??null,file.masks??null,file.intakeNote??null];
function recordedVersion(profile:unknown,entry:unknown):string|null{
 if(!Array.isArray(entry)||typeof entry[1]!=='string'||!/^[a-f0-9]{64}$/i.test(entry[1]))return null;
 return JSON.stringify([profile??'auto',...entry]);
}
async function version(file:CaseFile,profile:string){
 if(file.sha256&&/^[a-f0-9]{64}$/i.test(file.sha256)&&!file.frames?.length)return JSON.stringify([profile,...tuple(file)]);
 // Legacy sources without a byte hash must not reuse findings by filename.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([profile,tuple(file),file.text,file.image,file.binary,file.frames,file.referenceSource,file.librarySource])));
 return 'local:'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export function analysisMaterialVersions(analysis:Analysis):MaterialVersions{
 if(analysis.materialVersions)return analysis.materialVersions;
 try{const key=JSON.parse(analysis.materialsKey??'null');if(Array.isArray(key))return {files:(key[1]??[]).map((entry:unknown)=>recordedVersion(key[0],entry)).filter(Boolean),references:(key[2]??[]).map((entry:unknown)=>recordedVersion(key[0],entry)).filter(Boolean)};}catch{}
 return {files:[],references:[]};
}
function previousRecord(value:ClinicalCase):Record<string,unknown>|undefined{
 try{const snapshot=JSON.parse(value.analyses[0]?.inputSignature??'null');return snapshot&&typeof snapshot==='object'&&!Array.isArray(snapshot)?snapshot:undefined;}catch{return;}
}
export async function caseTurnPlan(value:ClinicalCase,force=false){
 const files=value.files.filter(file=>file.includeInAnalysis!==false),references=(value.library??[]).filter(file=>file.includeInAnalysis!==false);
 const versions:MaterialVersions={files:await Promise.all(files.map(file=>version(file,value.imageProfile??'auto'))),references:await Promise.all(references.map(file=>version(file,value.imageProfile??'auto')))};
 const earlier=value.analyses.map(analysisMaterialVersions),knownFiles=new Set(earlier.flatMap(item=>item.files)),knownReferences=new Set(earlier.flatMap(item=>item.references));
 const previous=previousRecord(value);
 const clinicalTextChanged=(value.analyses[0]?.clinicalContext!==undefined&&value.analyses[0].clinicalContext!==value.context)||Boolean(previous&&(previous.currentMedications??'')!==(value.currentMedications??''));
 const drugLabelsChanged=Boolean(previous&&JSON.stringify(previous.drugLabels??[])!==JSON.stringify(value.drugLabels?.map(label=>label.setId)??[]));
 const newFiles=files.filter((_,index)=>force||!knownFiles.has(versions.files[index])),newReferences=references.filter((_,index)=>force||!knownReferences.has(versions.references[index]));
 return {mode:force||!value.analyses.length?'analysis' as const:newFiles.length||newReferences.length||clinicalTextChanged||drugLabelsChanged?'materials' as const:'discussion' as const,files:newFiles,references:newReferences,versions,drugLabelsChanged};
}
/** Only observations returned by prior processing are reused, never pixel/base64 data.
 * A report about a replaced/excluded source remains history, not current evidence.
 */
export function retainedCaseReadings(value:ClinicalCase,versions:MaterialVersions,alreadyApproved='',newAnalyses=value.analyses):string{
 const active=value.files.filter(file=>file.includeInAnalysis!==false);
 const records=new Set<string>(),unbound=new Set<string>();
 for(const analysis of value.analyses){
  const known=new Set(analysisMaterialVersions(analysis).files);
  const current=(source:string,id?:string)=>{
   const uuid=id??source.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0];
   const matches=active.filter((file,index)=>known.has(versions.files[index])&&(uuid?(file.clientId??(file.sha256?`${file.sha256.slice(0,8)}-${file.sha256.slice(8,12)}-${file.sha256.slice(12,16)}-${file.sha256.slice(16,20)}-${file.sha256.slice(20,32)}`:'' )).toLowerCase()===uuid.toLowerCase():file.name===source));
   return matches.length===1;
  };
  const result=analysis.result;
  for(const entry of result.ledger)if(!current(entry.source,entry.clientId))unbound.add(entry.source);
  if(!newAnalyses.includes(analysis))continue;
  for(const entry of result.ledger)if(current(entry.source,entry.clientId))records.add(JSON.stringify({source:entry.source,status:entry.status,reason:entry.reason,labs:entry.labs,prose:entry.prose,printed:entry.printed,reading:entry.reading}));
  for(const reading of result.visualReadings??[])if(current(reading.source))records.add(JSON.stringify(reading));
  for(const reading of result.readings??[])if(current(reading.source))records.add(JSON.stringify(reading));
  for(const report of result.draft.studyReports??[])if(current(report.source))records.add(JSON.stringify(report));
 }
 const fresh=[...records].filter(record=>!alreadyApproved.includes(record));
 const warning=unbound.size?'UNBOUND HISTORICAL SOURCES — replaced, excluded, missing or ambiguously identified. Do not apply their old findings to current files: '+[...unbound].join(', '):'';
 return [fresh.length?'SAVED PROCESSING RESULTS — already obtained, no files reread in this turn. Provisional observations retain their original limitations; unassessed sources remain unassessed. Source hashes establish file identity, not patient identity or agreement between institutions.\n'+fresh.join('\n'):'',warning&&!alreadyApproved.includes(warning)?warning:''].filter(Boolean).join('\n');
}
export function retainedCaseReferences(value:ClinicalCase):CaseFile[]{
 const seen=new Set<string>();const files:CaseFile[]=[];
 for(const analysis of value.analyses)for(const source of analysis.result.citations??[]){
  const content=source.excerpt||source.abstract;if(!content?.trim())continue;
  // A reference gets a local passage ID and redacted metadata on reuse.
  // Keep the newest copy by its stable source identity, not those mutable fields.
  const key=source.url?JSON.stringify([source.url,source.excerpt?'excerpt':'abstract',source.excerpt?source.chapter??'':'']):source.passageId??JSON.stringify([source.title,content]);if(seen.has(key))continue;seen.add(key);
  const library=source.passageId?.match(/^library:([^:]+):(.+)$/),page=source.chapter?.match(/PDF\s+(\d+)/)?.[1];
  const matching=(value.library??[]).find(file=>library?file.librarySource?.documentId===library[1]&&file.librarySource?.chunkId===library[2]:source.url&&file.referenceSource?.url===source.url);
  if(matching?.includeInAnalysis===false)continue;
  try{
   const prior=JSON.parse(analysis.materialsKey??'null')?.[2]??[];
   const pinned=prior.find((entry:unknown)=>Array.isArray(entry)&&typeof entry[0]==='string'&&(matching?entry[0]===matching.name:entry[0].startsWith(source.title)));
   if(pinned&&(!matching||matching.sha256!==pinned[1]))continue;
  }catch{/* Unpinned automatically retrieved citations remain historical source text. */}

  if(library&&page)files.push({name:'saved-library-excerpt.txt',text:content,librarySource:{documentId:library[1],chunkId:library[2],title:source.title,page:Number(page)}});
  else if(source.url&&/^https:\/\//.test(source.url))files.push({name:'saved-reference.txt',text:content,referenceSource:{title:source.title,url:source.url,kind:source.excerpt?'excerpt':'abstract',...(source.year?{year:source.year}:{}),...(source.doi?{doi:source.doi}:{}),...(source.pmid?{pmid:source.pmid}:{}),...(source.chapter?{locator:source.chapter}:{})}});
  else files.push({name:'saved-source-excerpt.txt',text:source.title+'\n'+content});
 }
 return files.slice(0,32);
}
/** Never rebuild an already reviewed history from the original local note:
 * the physician may have manually removed identifiers from the outgoing copy.
 * Older cases without a receipt use only returned model/module results.
 */
export function caseDiscussionInput(value:ClinicalCase,versions:MaterialVersions,newText:{question?:string;note?:string;focus?:string}={}){
 const input=caseAnalysisInput(value,false,true);
 const approvedIndex=value.analyses.findIndex(analysis=>typeof analysis.approvedText==='string'&&Boolean(analysis.approvedText));
 const baseline=approvedIndex>=0?value.analyses[approvedIndex].approvedText:'';
 const additions=approvedIndex>=0?value.analyses.slice(0,approvedIndex+1):value.analyses;
 const outputs=additions.slice().reverse().map((analysis,index)=>[
  `Saved response ${index+1}: ${analysis.result.clinicalDraft==='generated'?'provisional completed answer':'INCOMPLETE — not a completed clinical assessment'}`,
  analysis.result.draft.summary,
  analysis.result.draft.report?clinicalReportText(analysis.result.draft.report):'',
  ...analysis.result.voices.filter(voice=>voice.status==='done').map(voice=>`${voice.id}: ${voice.text}`),
 ].filter(Boolean).join('\n')).join('\n\n');
 const previous=value.analyses[0];
 const observed=new Map(previous?.observationSnapshot?.map(item=>[item.id,item.text])??[]);
 const afterPrevious=(event:ClinicalCase['events'][number])=>event.at>(previous?.at??'')||Boolean(event.editedAt&&event.editedAt>(previous?.at??''));
 const freshNotes=value.events.filter(event=>event.text.trim()!==newText.note?.trim()&&(event.kind==='note'?(previous?.observationSnapshot?observed.get(event.id)!==event.text:afterPrevious(event)):event.kind==='decision'&&afterPrevious(event)));
 const changedContext=previous?.clinicalContext!==undefined&&previous.clinicalContext!==value.context?value.context:'';
 const oldRecord=previousRecord(value);
 const changedMedications=oldRecord&&(oldRecord.currentMedications??'')!==(value.currentMedications??'')?'NEW PHYSICIAN MEDICATION LIST:\n'+(value.currentMedications||'[list cleared; actual current medication use is unknown]'):'';
 const oldReports=Array.isArray(oldRecord?.moduleReports)?oldRecord.moduleReports:[];
 const newReports=(value.moduleReports??[]).filter(report=>!oldReports.some(old=>Array.isArray(old)&&old[0]===report.id&&old[2]===report.text)).map(report=>'SAVED MODULE REPORT — provisional, confirm patient/timing independently; source binding: '+(report.fileKeys.length&&report.fileKeys.every(key=>value.files.some(file=>file.sha256===key))?'current bytes':'not established')+'\n'+report.text);
 // A follow-up may name an old local file, while the saved reader knows only
 // its safe copy name. Resolve by the current byte version and stable source ID.
 const resolvedSources=new Set<string>();
 const ambiguousSources=new Set<string>();
 const referToSavedSource=(text:string)=>value.files.reduce((current,file)=>{
  if(!current.includes(file.name))return current;
  if(value.files.filter(item=>item.includeInAnalysis!==false&&item.name===file.name).length>1){ambiguousSources.add(file.name);return current;}
  const index=value.files.filter(item=>item.includeInAnalysis!==false).indexOf(file);if(index<0)return current;
  const id=file.clientId??(file.sha256?`${file.sha256.slice(0,8)}-${file.sha256.slice(8,12)}-${file.sha256.slice(12,16)}-${file.sha256.slice(16,20)}-${file.sha256.slice(20,32)}`:'');
  if(!id)return current;
  const names=[...new Set(value.analyses.filter(analysis=>analysisMaterialVersions(analysis).files.includes(versions.files[index])).flatMap(analysis=>analysis.result.ledger).filter(entry=>entry.source.toLowerCase().includes(id.toLowerCase())).map(entry=>entry.source))];
  if(names.length===1){resolvedSources.add(names[0]);return current.split(file.name).join(names[0]);}return current;
 },text);
 const question=referToSavedSource(newText.question?.trim()||'Continue the case discussion using the available saved results and newly added material, if any.');
 const newNote=newText.note&&referToSavedSource(newText.note);
 const sourceIdentity=resolvedSources.size?'CURRENT ATTACHMENT IDENTITY — the local filenames mentioned in the latest entry were resolved by current byte version to these saved outgoing copy names: '+[...resolvedSources].join(', ')+'. These are the same attachments renamed for privacy; an absent local filename is not an absent processing result. Use the saved processing status.':'';
 const newTurnText=[`NEW PHYSICIAN QUESTION: ${question}`,newText.focus,newNote,sourceIdentity&&!baseline?.includes(sourceIdentity)?sourceIdentity:'',ambiguousSources.size?'AMBIGUOUS ATTACHMENT NAME — multiple current attachments share a local filename mentioned in this entry. Do not select one by name or inherit its findings; ask the physician to choose the source ID.':'',changedMedications,...newReports,changedContext&&'NEW PHYSICIAN CLINICAL TEXT:\n'+changedContext,...freshNotes.map(note=>'NEW PHYSICIAN OBSERVATION:\n'+note.text)].filter(Boolean).join('\n\n');
 return {...input,newTurnText,text:[newTurnText,baseline,
  !baseline?'LEGACY CASE: the earlier exact approved input was not retained. Only returned processing results and model answers are available below. Do not reconstruct omitted original notes or identifiers; ask a focused question if essential information is absent.':'',
  outputs&&'PRIOR DISCUSSION — saved provisional model answers, not new patient facts:\n'+outputs,
  retainedCaseReadings(value,versions,baseline,baseline?additions:value.analyses),
 ].filter(Boolean).join('\n\n')};
}
