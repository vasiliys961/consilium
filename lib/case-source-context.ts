import type {ClinicalCase} from './casebook.ts';

/** Local retrieval may use the clinical record; external searches receive a short topic. */
export function caseLibraryQuery(value:ClinicalCase,question=''):string{
 const latest=question.trim()||value.workspaceDraft?.question?.trim()||value.events.slice().reverse().find(event=>event.kind==='question')?.text||value.question;
 const previous=value.analyses.find(item=>item.result.clinicalDraft==='generated')?.result.draft;
 const hypothesis=previous?.report?.problem||previous?.summary;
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
 // Unknown wording never becomes an automatic external search, even after
 // regexp redaction. The physician can type a short public topic in the module.
 return '';
}
export function startCaseSourceLookup(value:ClinicalCase,question:string,options:{explicit:boolean;guidelines:boolean},onTopic:(topic:string)=>void,search:(query:string)=>void){
 const topic=caseSourceTopic(value,question);
 const query=topic?(topic+(options.guidelines?' AND (guideline OR consensus OR recommendation)':'')).slice(0,300):'';
 onTopic(query);
 if(options.explicit&&query)search(query);
 return Boolean(options.explicit&&query);
}
