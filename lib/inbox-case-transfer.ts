import {readCases,persistCase,openNewCase,type ClinicalCase} from './casebook.ts';
import type {prepareFile} from './case-intake.ts';
import type {InboxFile} from './file-inbox.ts';

type Dependencies={readCases:typeof readCases;persistCase:typeof persistCase;prepareFile:typeof prepareFile};
/** Explicit local copy, preserving the inbox original and the latest target case history. */
export async function attachInboxFileToCase(caseId:string,file:InboxFile,deps:Dependencies={readCases,persistCase,prepareFile:async file=>(await import('./case-intake.ts')).prepareFile(file)}):Promise<ClinicalCase>{
 if(!caseId||file.deletedAt)throw Error('Выберите активный случай и файл вне корзины.');
 const available=(await deps.readCases(true)).find(c=>c.id===caseId&&!c.deletedAt&&c.status==='active');
 if(!available)throw Error('Случай недоступен или завершён. Выберите активный случай.');
 const prepared=await deps.prepareFile(new File([file.blob],file.name,{type:file.type}));
 // OCR may take time: reread before writing rather than replacing newer case edits.
 const latest=(await deps.readCases(true)).find(c=>c.id===caseId&&!c.deletedAt&&c.status==='active');
 if(!latest)throw Error('Случай недоступен или завершён. Выберите активный случай.');
 if(latest.files.some(item=>item.sha256===prepared.sha256))return latest;
 const next={...latest,files:[...latest.files,prepared],updated:new Date().toISOString()};
 await deps.persistCase(next);return next;
}

export async function createCaseFromInboxFile(file:InboxFile):Promise<ClinicalCase>{
 if(file.deletedAt)throw Error('Сначала восстановите файл из корзины.');
 const {prepareFile}=await import('./case-intake.ts');
 const prepared=await prepareFile(new File([file.blob],file.name,{type:file.type}));
 return openNewCase(await readCases(),[prepared]);
}
