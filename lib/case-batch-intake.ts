import {catalogZip} from '../packages/intake/zip.ts';
export const CASE_BATCH_FILES=200,CASE_BATCH_BYTES=64*1024*1024;
export type BatchIssue={name:string;code:'hidden'|'path'|'limit'|'archive'|'unreadable'|'nested'};
export type CaseBatch={files:File[];issues:BatchIssue[]};
function safePath(name:string){const normalized=name.replace(/\\/g,'/');return Boolean(normalized)&&!normalized.startsWith('/')&&!/^[a-z]:/i.test(normalized)&&!normalized.includes('\0')&&!normalized.split('/').some(part=>part==='..');}
function hidden(name:string){return name.replace(/\\/g,'/').split('/').some(part=>part.startsWith('.')||part==='__MACOSX');}
function declaredEntries(bytes:Uint8Array){for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes[i]===80&&bytes[i+1]===75&&bytes[i+2]===5&&bytes[i+3]===6)return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint16(i+10,true);return 0;}
function mime(name:string){const ext=name.split('.').pop()?.toLowerCase();return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',dcm:'application/dicom',dicom:'application/dicom',mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',wav:'audio/wav',mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',aac:'audio/aac'} as Record<string,string>)[ext??'']??'application/octet-stream';}
/** Local-only, one archive level. DICOM-only archives retain their original series identity. */
export async function expandCaseBatch(input:Iterable<File>,signal?:AbortSignal):Promise<CaseBatch>{
 const result:CaseBatch={files:[],issues:[]};let total=0,processed=0;
 const add=(file:File)=>{if(result.files.length>=CASE_BATCH_FILES||total+file.size>CASE_BATCH_BYTES){result.issues.push({name:file.name,code:'limit'});return;}total+=file.size;result.files.push(file);};
 for(const file of input){
  signal?.throwIfAborted();if(++processed>CASE_BATCH_FILES){result.issues.push({name:file.name,code:'limit'});break;}
  const name=(file as File&{webkitRelativePath?:string}).webkitRelativePath||file.name;
  if(!safePath(name)){result.issues.push({name:file.name,code:'path'});continue;}
  if(hidden(name)){result.issues.push({name:file.name,code:'hidden'});continue;}
  if(!/\.zip$/i.test(file.name)){add(file);continue;}
  if(file.size>CASE_BATCH_BYTES){result.issues.push({name:file.name,code:'limit'});continue;}
  let bytes:Uint8Array;try{bytes=new Uint8Array(await file.arrayBuffer());}catch{result.issues.push({name:file.name,code:'unreadable'});continue;}signal?.throwIfAborted();const count=declaredEntries(bytes);
  if(!count||count>CASE_BATCH_FILES){result.issues.push({name:file.name,code:count?'limit':'archive'});continue;}
  const entries=catalogZip(bytes,'full');if(!entries.length){result.issues.push({name:file.name,code:'archive'});continue;}
  const visible=entries.filter(entry=>!hidden(entry.name)&&safePath(entry.name));
  if(visible.length&&visible.length===entries.length&&visible.every(entry=>/\.(dcm|dicom)$/i.test(entry.name))){add(file);continue;}
  for(const entry of entries){
   signal?.throwIfAborted();if(!safePath(entry.name)){result.issues.push({name:entry.name,code:'path'});continue;}
   if(hidden(entry.name)){result.issues.push({name:entry.name,code:'hidden'});continue;}
   if(/\.zip$/i.test(entry.name)){result.issues.push({name:entry.name,code:'nested'});continue;}
   if(result.files.length>=CASE_BATCH_FILES||entry.bytes>CASE_BATCH_BYTES-total){result.issues.push({name:entry.name,code:'limit'});continue;}
   const data=await entry.open(Math.min(24*1024*1024,CASE_BATCH_BYTES-total));signal?.throwIfAborted();
   if(!data){result.issues.push({name:entry.name,code:'unreadable'});continue;}
   add(new File([new Uint8Array(data)],entry.name,{type:mime(entry.name)}));
  }
 }
 return result;
}
