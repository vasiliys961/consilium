import {readCases,persistCase,persistCaseToolNote,type ClinicalCase} from './casebook.ts';
export async function saveCaseToolNote(caseId:string,id:string,text:string,deps?:{readCases:typeof readCases;persistCase:typeof persistCase}):Promise<ClinicalCase>{
 if(!deps)return persistCaseToolNote(caseId,id,text);
 const c=(await deps.readCases(true)).find(c=>c.id===caseId&&!c.deletedAt&&c.status==='active');
 if(!c)throw Error('Случай недоступен или завершён. Выберите активный случай.');
 if(c.events.some(e=>e.id===id))return c;
 const at=new Date().toISOString(),next={...c,updated:at,events:[...c.events,{id,at,kind:'note' as const,text}]};await deps.persistCase(next);return next;
}
