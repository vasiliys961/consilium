export const REFERENCE_SOURCES=['pubmed','europepmc','arxiv','doaj'] as const;
export type ReferenceSource=typeof REFERENCE_SOURCES[number];
export type Reference={id:string;title:string;url:string;source:ReferenceSource|'manual';year?:string;doi?:string;pmid?:string;fullTextUrl?:string;preprint?:boolean;abstract?:string};
export type SearchReply={query:string;results:Reference[];failures:ReferenceSource[]};
export function publicReferenceUrl(value:unknown):string|undefined{
 if(typeof value!=='string'||value.length>2048)return;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(u.hostname)||u.hostname.endsWith('.local'))return;return u.toString();}catch{return;}
}
const text=(v:unknown,max=600)=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
export function validReference(value:unknown):Reference|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>,url=publicReferenceUrl(v.url),title=text(v.title);
 if(!url||!title||!['manual',...REFERENCE_SOURCES].includes(String(v.source)))return null;
 const doi=text(v.doi,200).replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'');
 return {id:url,title,url,source:v.source as Reference['source'],...(typeof v.year==='string'&&/^\d{4}$/.test(v.year)?{year:v.year}:{}),...(doi?{doi}:{}),...(typeof v.pmid==='string'&&/^\d+$/.test(v.pmid)?{pmid:v.pmid}:{}),...(publicReferenceUrl(v.fullTextUrl)?{fullTextUrl:publicReferenceUrl(v.fullTextUrl)}:{}),...(text(v.abstract,6000)?{abstract:text(v.abstract,6000)}:{}),...(v.preprint===true?{preprint:true}:{})};
}
export const referenceIdentity=(item:Reference)=>item.doi?'doi:'+item.doi.toLowerCase():item.pmid?'pmid:'+item.pmid:item.url;
export async function referenceEventId(item:Reference):Promise<string>{const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(referenceIdentity(item)));return 'reference-'+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');}
export function uniqueReferences(items:Reference[]):Reference[]{
 const seen=new Set<string>();return items.filter(item=>{const key=referenceIdentity(item);if(seen.has(key))return false;seen.add(key);return true;});
}
