import {caseSignature,type ClinicalCase,type Analysis} from './casebook.ts';
import {pendingCaseMaterials,pendingObservations} from './case-followup.ts';
import type {caseTurnPlan} from './case-turn.ts';
/** Text alone is sufficient; after an answer only a new entry or changed evidence lights Send. */
export function caseComposerReady(value:ClinicalCase,question='',note='',plan?:Awaited<ReturnType<typeof caseTurnPlan>>){
 if(question.trim()||note.trim())return true;
 const latest=value.analyses[0];
 if(!latest)return Boolean(value.context.trim()||value.question.trim()||value.files.some(f=>f.includeInAnalysis!==false)||(value.library??[]).some(f=>f.includeInAnalysis!==false)||pendingObservations(value).length);
 return latest.result.clinicalDraft!=='generated'||(plan?plan.mode!=='discussion':pendingCaseMaterials(value).length>0)||pendingObservations(value).length>0||Boolean(latest.inputSignature&&latest.inputSignature!==caseSignature(value));
}
export function chronologicalAnalyses(analyses:readonly Analysis[]){return [...analyses].reverse();}
export function selectedDiscussionFocus(value:ClinicalCase,ids:readonly string[]){
 const selected=chronologicalAnalyses(value.analyses).filter(analysis=>ids.includes(analysis.id));
 return selected.length?'FOCUS OF THIS QUESTION — discuss the following saved provisional responses; use the rest of the case only as context, not as newly established facts:\n'+selected.map(analysis=>'Response '+analysis.id+'\n'+analysis.result.draft.summary).join('\n\n'):'';
}
export function caseUsageSummary(value:ClinicalCase){
 let billed=0,estimated=0,unknown=0;
 const validAmount=(amount:unknown):amount is number=>typeof amount==='number'&&Number.isFinite(amount)&&amount>=0;
 for(const analysis of value.analyses){const cost=analysis.result.cost;if(cost.calls?.length){for(const call of cost.calls){if(!validAmount(call.usd)){unknown++;continue;}if(call.billingSource==='openrouter')billed+=call.usd;else estimated+=call.usd;if(call.usageAvailable===false)unknown++;}}else if(validAmount(cost.totalUsd)&&cost.totalUsd>0)estimated+=cost.totalUsd;}
 const speech=Array.isArray(value.speechReceipts)?value.speechReceipts.filter(receipt=>receipt&&typeof receipt.id==='string'&&typeof receipt.at==='string'&&typeof receipt.model==='string'):[];
 for(const receipt of speech){if(!validAmount(receipt.costUsd))unknown++;else billed+=receipt.costUsd;}
 return {billed,estimated,unknown,speech};
}
