import type {Reference} from './reference-types.ts';
import type {CaseFile} from './conductor.ts';
export async function referenceCaseFile(ref:Reference):Promise<CaseFile|undefined>{
 if(!ref.abstract?.trim())return;
 const text=ref.abstract.trim();
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([ref.url,text])));
 const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 return {name:ref.title.slice(0,200)+'.txt',text,sha256,bytes:new TextEncoder().encode(text).length,
  referenceSource:{title:ref.title,url:ref.url,kind:'abstract',...(ref.year?{year:ref.year}:{}),...(ref.doi?{doi:ref.doi}:{}),...(ref.pmid?{pmid:ref.pmid}:{})}};
}
export async function pinLibraryFiles(files:readonly CaseFile[]):Promise<CaseFile[]>{
 return Promise.all(files.filter(file=>file.librarySource&&(file.text?.trim()||file.image)).map(async file=>{
  const source=file.librarySource!;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([source.documentId,source.chunkId,file.text,file.image])));
  const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  return {...file,sha256,name:source.title.slice(0,200)+' · PDF '+source.page};
 }));
}

/** Pinned selections, including disabled sources, take precedence over automatic retrieval. */
export function newCaseReferences(pinned:readonly CaseFile[],retrieved:readonly CaseFile[]):CaseFile[]{
 const identity=(file:CaseFile)=>file.librarySource?'library:'+JSON.stringify([file.librarySource.documentId,file.librarySource.chunkId]):file.referenceSource?'reference:'+file.referenceSource.url:file.sha256?'sha:'+file.sha256:JSON.stringify([file.name,file.text,file.image]);
 const seen=new Set(pinned.map(identity));
 return retrieved.filter(file=>{const key=identity(file);if(seen.has(key))return false;seen.add(key);return true;});
}
