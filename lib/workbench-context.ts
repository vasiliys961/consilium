import {studyReportsText} from './study-report.ts';
import type {CaseResult} from './conductor.ts';
/** A new standalone question has no inherited clinical history unless the physician opts in. */
export function workbenchRequestText(question:string,previous:CaseResult|undefined,continueDiscussion=false){
 if(!continueDiscussion||previous?.clinicalDraft!=='generated')return question;
 return question+`\n\nPrevious unsigned discussion. Reconcile with the current question and files, including new or removed material. Do not treat prior hypotheses as verified evidence.\n${previous.draft.summary.slice(0,2500)}\n${JSON.stringify(previous.draft.studyReports??[]).slice(0,7000)}`;
}

/** Preserve the independent study report while localizing its application-owned heading and training provenance. */
export function workbenchResultDescription(result:CaseResult,conclusionLabel:string,trainingNotice:string){
 if(!result.draft.studyReports?.length)return result.draft.summary;
 const description=studyReportsText(result.draft.studyReports,conclusionLabel);
 return result.clinicalRoute?.mode==='training'?trainingNotice+'\n\n'+description:description;
}
