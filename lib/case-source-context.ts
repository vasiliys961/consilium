import type {ClinicalCase} from './casebook.ts';
import {redactText} from '../packages/intake/redact.ts';

/** Local retrieval may use the clinical record; external searches receive a short topic. */
export function caseLibraryQuery(value:ClinicalCase,question=''):string{
 const latest=question.trim()||value.workspaceDraft?.question?.trim()||value.events.slice().reverse().find(event=>event.kind==='question')?.text||value.question;
 const hypothesis=value.analyses.find(item=>item.result.clinicalDraft==='generated')?.result.draft.report?.problem;
 return [latest,hypothesis,value.context,...value.events.filter(event=>event.kind==='note').slice(-2).map(event=>event.text)].filter(Boolean).join('\n').slice(0,4000);
}
export function caseSourceTopic(value:ClinicalCase,question=''):string{
 const context=caseLibraryQuery(value,question);
 // This is a search vocabulary, not a diagnosis. Never send the patient record
 // to a public database just because the physician selected source search.
 const topics:Array<[RegExp,string]>=[
  [/пневмон|pneumonia|neumon|pneumonie|肺炎/iu,'pneumonia'],
  [/плевр|эмпием|pleur|empyema/iu,'pleural effusion empyema'],
  [/каш[её]л|кашл|cough|toux|tosse|咳/iu,'cough'],
  [/лихорад|температур|fever|febr|fiebre/iu,'fever'],
  [/антибиот|antibiot/iu,'antibiotic treatment'],
  [/мокрот|sputum/iu,'sputum'],
  [/фибрилляц|fibrillation/iu,'atrial fibrillation'],
  [/боль.*груд|chest pain/iu,'chest pain'],
  [/диабет|diabet/iu,'diabetes'],
  [/гипертенз|hypertension/iu,'hypertension'],
  [/тромбоэмбол|pulmonary embol/iu,'pulmonary embolism'],
 ];
 const found=topics.filter(([pattern])=>pattern.test(context)).map(([,topic])=>topic);
 if(found.length)return found.slice(0,5).join(' ').slice(0,240);
 const problem=value.analyses.find(item=>item.result.clinicalDraft==='generated')?.result.draft.report?.problem;
 return redactText(question.trim()||problem||value.question||'').text.replace(/https?:\/\/\S+/g,' ').replace(/\b\d[\d./:-]*\b/g,' ').replace(/\s+/g,' ').trim().slice(0,240);
}
