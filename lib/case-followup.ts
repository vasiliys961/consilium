import {persistFollowupObservation,caseSignature,type ClinicalCase,type Event} from './casebook.ts';

export function observationSnapshot(value:ClinicalCase){return value.events.filter(event=>event.kind==='note').map(({id,text,editedAt})=>({id,text,...(editedAt?{editedAt}:{})}));}
/** Only a completed clinical synthesis consumes observations; a failed attempt never does. */
export function pendingObservations(value:ClinicalCase):Event[]{
 const previous=value.analyses.find(analysis=>analysis.result.clinicalDraft==='generated'&&!analysis.id.startsWith('instrument-'));
 if(!previous)return value.events.filter(event=>event.kind==='note');
 if(previous.observationSnapshot){const seen=new Map(previous.observationSnapshot.map(event=>[event.id,event]));return value.events.filter(event=>event.kind==='note'&&(seen.get(event.id)?.text!==event.text||seen.get(event.id)?.editedAt!==event.editedAt));}
 const cutoff=previous.dynamics?.startedAt??previous.at;
 return value.events.filter(event=>event.kind==='note'&&(event.at>cutoff||Boolean(event.editedAt&&event.editedAt>cutoff)));
}
/** Durable physician observation, independent of any model or configuration. */
export async function saveCaseFollowup(value:ClinicalCase,text:string,id=crypto.randomUUID()):Promise<ClinicalCase>{
 return persistFollowupObservation(value,text,id);
}

export function latestCaseSummary(value:ClinicalCase){
 const analysis=value.analyses.find(item=>item.result.clinicalDraft==='generated');
 return analysis?{analysis,previous:analysis!==value.analyses[0]||Boolean(analysis.inputSignature&&analysis.inputSignature!==caseSignature(value))||pendingObservations(value).length>0}:null;
}

export function hasCaseAnalysisInput(value:ClinicalCase,question='',goal='',note=''){return Boolean(question.trim()||goal.trim()||note.trim()||value.context.trim()||value.question.trim()||value.files.length||(value.library?.length??0)||value.analyses.length||value.events.some(event=>event.kind==='note'&&event.text.trim()));}

/** An explicit per-case choice survives reload; a locked teaching station always uses Haiku. */
export function caseAnalysisModel(value:Pick<ClinicalCase,'analysisModel'>|null,trainingLocked=false){return trainingLocked?'haiku':value?.analysisModel==='opus'?'opus':value?.analysisModel==='haiku'?'haiku':'sonnet';}

export function pendingCaseMaterials(value:ClinicalCase){
 const previous=value.analyses.find(item=>item.result.clinicalDraft==='generated'&&!item.id.startsWith('instrument-'));
 let before=new Set<string>();
 try{const snapshot=JSON.parse(previous?.materialsKey??'null');if(Array.isArray(snapshot))before=new Set(snapshot.slice(1).flatMap((group:unknown)=>Array.isArray(group)?group.map((entry:unknown)=>JSON.stringify(entry)):[]));}catch{}
 return [...value.files,...value.library??[]].filter(file=>file.includeInAnalysis!==false&&!before.has(JSON.stringify([file.name,file.sha256,file.imageProfile,file.masks,file.intakeNote])));
}
