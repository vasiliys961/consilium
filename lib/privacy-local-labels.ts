import type {CaseFile,ConductInput} from './conductor.ts';
export function localReviewFiles(body:ConductInput){
 const names=new Map<string,string>();
 const group=(files:CaseFile[]|undefined)=>files?.map(file=>{const clientId=file.clientId&&/^[a-f0-9-]{36}$/i.test(file.clientId)?file.clientId:crypto.randomUUID();names.set(clientId,file.name);return {...file,clientId};});
 return {body:{...body,files:group(body.files),referenceFiles:group(body.referenceFiles)},names};
}
/** Lookup stays in browser memory. It is never merged into prepared or approved input. */
export function reviewLocalName(names:Map<string,string>,file:{name:string;clientId?:string}){
 const id=file.clientId??file.name.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i)?.[0];
 return id?names.get(id):undefined;
}
