import type { CaseFile } from './conductor.ts';
import { topicTerms, type Citation } from './literature.ts';
export interface RetrievedPassage {id:string;title:string;locator:string;text:string;score:number;reference?:NonNullable<CaseFile['referenceSource']>}
function words(text:string):string[]{return topicTerms(text,10000).map(word=>word.length>6?word.slice(0,-2):word);}
export function retrievePassages(query:string,files:readonly CaseFile[],limit=6):RetrievedPassage[]{
 const selected:RetrievedPassage[]=files.filter(file=>(file.librarySource||file.referenceSource)&&file.text?.trim()).slice(0,limit).map(file=>file.referenceSource?{id:'reference:'+encodeURIComponent(file.referenceSource.url),title:file.referenceSource.title,locator:file.referenceSource.locator||(file.referenceSource.kind==='abstract'?'Abstract only; full text not read':'Previously available source excerpt'),text:file.text!.slice(0,6000),score:1,reference:file.referenceSource}:{id:`library:${file.librarySource!.documentId}:${file.librarySource!.chunkId}`,title:file.librarySource!.title,locator:`страница PDF ${file.librarySource!.page}`,text:file.text!.slice(0,6500),score:1});
 const terms=words(query);if(!terms.length)return selected;
 const chunks:RetrievedPassage[]=[];
 for(const file of files){if(file.librarySource||file.referenceSource)continue;const text=file.text?.trim();if(!text)continue;
  const sections=text.split(/\f/);
  sections.forEach((section,page)=>{
   for(let offset=0;offset<section.length;offset+=1000){const fragment=section.slice(offset,offset+1300);const tokens=words(fragment);const matched=terms.filter(term=>tokens.some(token=>token===term));
    if(!matched.length)continue;
    const score=matched.length/Math.sqrt(Math.max(tokens.length,1));
    chunks.push({id:`rag:${file.sha256?.slice(0,12)||encodeURIComponent(file.name)}:${page+1}:${offset}`,title:file.name,locator:sections.length>1?`страница ${page+1}, символ ${offset+1}`:`текстовый фрагмент ${Math.floor(offset/1000)+1}, символ ${offset+1}`,text:fragment,score});
   }
  });
 }
 return [...selected,...chunks.sort((a,b)=>b.score-a.score).slice(0,Math.max(0,limit-selected.length))];
}
export function passageCitations(passages:readonly RetrievedPassage[],retrieved:string):Citation[]{
 return passages.map(p=>({shelf:'local',title:p.title,retrieved,license:null,country:null,journal:null,pdf:null,edition:null,chapter:p.locator,page:null,passageId:p.id,
  ...(p.reference?{url:p.reference.url,year:p.reference.year??null,doi:p.reference.doi,pmid:p.reference.pmid??null,...(p.reference.kind==='excerpt'?{excerpt:p.text}:{abstract:p.text})}:{url:null,year:null,pmid:null,excerpt:p.text})}));
}
