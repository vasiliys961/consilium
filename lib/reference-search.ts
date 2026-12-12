import {SaxesParser} from 'saxes';
import {redactText} from '../packages/intake/redact.ts';
import {REFERENCE_SOURCES,validReference,publicReferenceUrl,uniqueReferences,type Reference,type ReferenceSource,type SearchReply} from './reference-types.ts';
export {REFERENCE_SOURCES} from './reference-types.ts';
export type {ReferenceSource,SearchReply} from './reference-types.ts';
const text=(v:unknown,max=600)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
export function referenceQuery(value:unknown):string{
 const q=typeof value==='string'?value.trim():'';
 if(q.length<2||q.length>300)throw Error('query');
 const clean=redactText(q).text.trim();if(clean.length<2)throw Error('query');return clean;
}
async function get(url:URL,fetchImpl:typeof fetch,signal?:AbortSignal){
 const response=await fetchImpl(url,{signal:AbortSignal.any([AbortSignal.timeout(12000),...(signal?[signal]:[])]),headers:{Accept:'application/json, application/atom+xml'}});
 if(!response.ok)throw Error('upstream');const body=await response.text();if(body.length>2_000_000)throw Error('size');return body;
}
async function searchOne(source:ReferenceSource,query:string,fetchImpl:typeof fetch,signal?:AbortSignal):Promise<Reference[]>{
 const output:unknown[]=[];
 if(source==='pubmed'){
  const search=new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');search.search=new URLSearchParams({db:'pubmed',term:query,retmode:'json',retmax:'12',sort:'relevance'}).toString();
  const ids=JSON.parse(await get(search,fetchImpl,signal)).esearchresult?.idlist;
  if(!Array.isArray(ids))throw Error('format');const valid=ids.filter(x=>typeof x==='string'&&/^\d+$/.test(x)).slice(0,12);if(!valid.length)return [];
  const summary=new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');summary.search=new URLSearchParams({db:'pubmed',id:valid.join(','),retmode:'json'}).toString();
  const data=JSON.parse(await get(summary,fetchImpl,signal)).result;if(!data||typeof data!=='object')throw Error('format');
  for(const id of valid){const a=data[id];if(!a)continue;const doi=a.articleids?.find((v:any)=>v.idtype==='doi')?.value;const pmc=a.articleids?.find((v:any)=>v.idtype==='pmc')?.value;
   output.push({title:a.title,url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',source,pmid:id,doi,year:text(a.pubdate).match(/\d{4}/)?.[0],...(/^PMC\d+$/.test(pmc??'')?{fullTextUrl:'https://pmc.ncbi.nlm.nih.gov/articles/'+pmc+'/'}:{})});}
 }else if(source==='europepmc'){
  const url=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');url.search=new URLSearchParams({query,format:'json',pageSize:'15',resultType:'core'}).toString();
  const items=JSON.parse(await get(url,fetchImpl,signal)).resultList?.result;if(!Array.isArray(items))throw Error('format');
  for(const a of items){const pmid=/^\d+$/.test(String(a.pmid??''))?String(a.pmid):undefined;const pmc=/^PMC\d+$/.test(String(a.pmcid??''))?a.pmcid:undefined;
   const url=pmid?'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/':pmc?'https://europepmc.org/articles/'+pmc:publicReferenceUrl(a.doi?'https://doi.org/'+a.doi:undefined);
   if(url)output.push({title:a.title,url,source,doi:a.doi,pmid,abstract:a.abstractText,year:String(a.pubYear??''),...(pmc?{fullTextUrl:'https://europepmc.org/articles/'+pmc}:{}),preprint:a.source==='PPR'});}
 }else if(source==='doaj'){
  const url=new URL('https://doaj.org/api/search/articles/'+encodeURIComponent(query));url.search=new URLSearchParams({pageSize:'12',page:'1'}).toString();
  const items=JSON.parse(await get(url,fetchImpl,signal)).results;if(!Array.isArray(items))throw Error('format');
  for(const a of items){if(!/^[a-f0-9-]+$/i.test(String(a.id)))continue;output.push({title:a.bibjson?.title,url:'https://doaj.org/article/'+a.id,source,year:String(a.bibjson?.year??''),doi:a.bibjson?.identifier?.find((x:any)=>x.type==='doi')?.id});}
 }else{
  const url=new URL('https://export.arxiv.org/api/query');url.search=new URLSearchParams({search_query:query.startsWith('all:')?query:'all:'+query,start:'0',max_results:'12',sortBy:'relevance'}).toString();
  const xml=await get(url,fetchImpl,signal);const parser=new SaxesParser({xmlns:false});let entry:Record<string,string>|null=null;let tag='';let feedSeen=false;
  parser.on('doctype',()=>{throw Error('doctype');});parser.on('error',()=>{throw Error('xml');});
  parser.on('opentag',node=>{tag=node.name.split(':').at(-1)!;if(tag==='feed')feedSeen=true;if(tag==='entry')entry={};});
  const append=(data:string)=>{if(entry&&['id','title','published','summary'].includes(tag))entry[tag]=((entry[tag]??'')+data).slice(0,10000);};parser.on('text',append);parser.on('cdata',append);
  parser.on('closetag',node=>{if(node.name.split(':').at(-1)==='entry'&&entry){if(/api\/errors/.test(entry.id??'')||entry.title?.trim()==='Error')throw Error('arxiv_error');const match=entry.id?.trim().match(/^https?:\/\/arxiv\.org\/abs\/([a-zA-Z0-9.\/-]+)$/);if(match)output.push({title:entry.title,url:'https://arxiv.org/abs/'+match[1],source,year:entry.published?.slice(0,4),abstract:entry.summary,preprint:true});entry=null;}tag='';});parser.write(xml).close();if(!feedSeen)throw Error('format');
 }
 return output.map(validReference).filter((item):item is Reference=>Boolean(item));
}
export async function searchReferences(query:string,source:ReferenceSource|'all',fetchImpl:typeof fetch=fetch,signal?:AbortSignal):Promise<SearchReply>{
 const cleaned=referenceQuery(query),sources=source==='all'?REFERENCE_SOURCES:[source];if(!sources.every(s=>REFERENCE_SOURCES.includes(s)))throw Error('source');
 const pleurisy=/^плеврит(?:ы)?$/iu.test(cleaned);
 const clinicalQuery='(pleurisy OR pleuritis OR "pleural effusion")';
 const results=await Promise.allSettled(sources.map(s=>searchOne(s,
  pleurisy&&(s==='pubmed'||s==='europepmc')?clinicalQuery:cleaned,fetchImpl,signal)));
 const references=uniqueReferences(results.flatMap(result=>result.status==='fulfilled'?result.value:[]));
 if(pleurisy){
  const topical=(ref:Reference)=>/плеврит|\b(?:pleurisy|pleuritis|pleural effusions?)\b/iu.test(ref.title);
  return {query:cleaned,results:references.filter(topical).sort((a,b)=>
   Number(/guideline|clinical practice|рекомендац/iu.test(b.title))-Number(/guideline|clinical practice|рекомендац/iu.test(a.title))),
   failures:sources.filter((_,i)=>results[i].status==='rejected')};
 }
 return {query:cleaned,results:references,failures:sources.filter((_,i)=>results[i].status==='rejected')};
}
