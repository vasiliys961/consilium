import {libraryQueryPlan,libraryQueryWords,type LibraryQueryPlan} from './library-query.ts';
export interface LibrarySearchPlan {subjects:string[][];keywords:string[]}
export function readLibrarySearchPlan(raw:string):LibrarySearchPlan|null{
 try{
  const value=JSON.parse(raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
  if(!value||!Array.isArray(value.subjects)||value.subjects.length>3||!Array.isArray(value.keywords)||value.keywords.length>12)return null;
  const valid=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=120&&!/[\n\r]/.test(v);
  if(value.subjects.some((group:unknown)=>!Array.isArray(group)||!group.length||group.length>8||!group.every(term=>valid(term)&&libraryQueryWords(String(term)).length>0))||!value.keywords.every(valid))return null;
  return {subjects:value.subjects.map((group:string[])=>[...new Set(group.map(v=>v.trim()))]),keywords:[...new Set<string>(value.keywords.map((v:string)=>v.trim()))]};
 }catch{return null;}
}
export function plannedLibraryQuery(query:string,searchPlan?:LibrarySearchPlan):LibraryQueryPlan{
 if(!searchPlan)return libraryQueryPlan(query);
 return {groups:searchPlan.subjects,keywords:[...new Set([...libraryQueryWords(query),...searchPlan.subjects.flat(),...searchPlan.keywords])],requireAll:false,visualRequest:libraryQueryPlan(query).visualRequest};
}
