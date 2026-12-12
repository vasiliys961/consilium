import type {ClinicalCase} from './casebook.ts';import type {CaseFile} from './conductor.ts';
import {validReference,publicReferenceUrl,type Reference} from './reference-types.ts';import {caseSourceLinks} from './case-source-links.ts';
import {analysisMaterialVersions,type MaterialVersions} from './case-turn.ts';import {citationPassages} from './literature.ts';
export type CaseSourceCard={key:string;title:string;url?:string;year?:string;kind:'link'|'abstract'|'excerpt'|'document'|'summary';file?:CaseFile;index?:number;reference?:Reference;locator?:string};
const str=(value:unknown)=>typeof value==='string'?value:'';
export function caseSourceCards(value:ClinicalCase):CaseSourceCard[]{
 const metadata=value.events.flatMap(event=>{const ref=validReference(event.reference);return ref?[ref]:[];}),represented=new Set<string>(),cards:CaseSourceCard[]=[];
 for(const [index,file] of (value.library??[]).entries()){
  const reference=file.referenceSource,book=file.librarySource,url=publicReferenceUrl(reference?.url),meta=validReference(value.events.find(event=>Boolean(file.sha256)&&event.id.endsWith(':'+file.sha256))?.reference)??[...metadata].reverse().find(item=>item.url===url),summary=value.guidelineReports?.find(item=>item.referenceSha256===file.sha256);
  if(url)represented.add(url);
  const kind:CaseSourceCard['kind']=summary?'summary':reference?.kind==='abstract'?'abstract':reference?.kind==='excerpt'||book?'excerpt':'document';
  cards.push({key:'file:'+index+':'+(file.sha256??file.name),title:str(reference?.title)||str(book?.title)||summary?.result.topic||file.name,kind,file,index,...(meta?{reference:meta}:{}),...(url?{url}:book&&typeof book.documentId==='string'?{url:'/library?'+new URLSearchParams({book:book.documentId,...(Number.isFinite(book.page)?{page:String(book.page)}:{}),case:value.id,returnCase:value.id})}:{}),year:str(reference?.year)||meta?.year,locator:str(reference?.locator)||(book&&Number.isFinite(book.page)?'PDF '+book.page:undefined)});
 }
 for(const reference of metadata){if(represented.has(reference.url))continue;represented.add(reference.url);cards.push({key:'link:'+reference.url,title:reference.title,url:reference.url,year:reference.year,kind:'link',reference});}
 for(const raw of caseSourceLinks(value.events)){const url=publicReferenceUrl(raw);if(!url||represented.has(url))continue;represented.add(url);cards.push({key:'link:'+url,title:url,url,kind:'link'});}
 return cards;
}
/** Requires the exact current version, available passage text, and an explicit unheld citation in the answer. */
export function caseSourceWasCited(value:ClinicalCase,file:CaseFile,versions:MaterialVersions):boolean{
 const selected=(value.library??[]).filter(item=>item.includeInAnalysis!==false),index=selected.indexOf(file);if(index<0||!versions.references[index]||!file.text?.trim())return false;
 for(const analysis of value.analyses){if(!analysisMaterialVersions(analysis).references.includes(versions.references[index]))continue;
  for(const citation of (analysis.result.citations??[]).flatMap(citationPassages)){
   const content=citation.excerpt||citation.abstract;if(!content)continue;
   const matches=file.referenceSource?citation.url===file.referenceSource.url&&content.replace(/\s+/g,' ').trim()===file.text.slice(0,6000).replace(/\s+/g,' ').trim():file.librarySource?citation.passageId===`library:${file.librarySource.documentId}:${file.librarySource.chunkId}`&&content.replace(/\s+/g,' ').trim()===file.text.slice(0,6500).replace(/\s+/g,' ').trim():false;
   if(matches&&(analysis.result.draft.statements??[]).some(statement=>!statement.held&&[citation.passageId,citation.url,citation.pmid?'pmid:'+citation.pmid:undefined].filter(Boolean).includes(statement.source??'')))return true;
  }
 }
 return false;
}
