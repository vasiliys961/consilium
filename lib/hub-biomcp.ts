import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process';
import {readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {hubContainsCredential} from './hub-assistant-guard.ts';
import type {Reference} from './reference-types.ts';

export const HUB_BIOMCP_VERSION='0.9.3';
const MAX_REPLY=512*1024;
export async function hubBioMcpRuntime(root=process.cwd()){
 const directory=resolve(root,'.runtime/hub-biomcp'),binary=resolve(directory,'biomcp');
 try{
  const [stat,receiptText]=await Promise.all([lstat(binary),readFile(resolve(directory,'receipt.json'),'utf8')]);
  const receipt=JSON.parse(receiptText);
  if(!stat.isFile()||!(stat.mode&0o111)||stat.isSymbolicLink()||stat.size>96*1024*1024||receipt.package!=='biomcp-cli'||receipt.version!==HUB_BIOMCP_VERSION||!/^[a-f0-9]{64}$/.test(receipt.binarySha256))return null;
  const hash=createHash('sha256').update(await readFile(binary)).digest('hex');
  return hash===receipt.binarySha256?{binary,version:HUB_BIOMCP_VERSION}:null;
 }catch{return null;}
}
type Launch=()=>ChildProcessWithoutNullStreams;
/** One initialize/list/search exchange; no arbitrary commands or model tool loop. */
export async function callHubBioMcp(query:string,launch:Launch,signal?:AbortSignal,timeoutMs=45000):Promise<unknown>{
 if(!query.trim()||query.length>256||hubContainsCredential(query)||/[\u0000-\u001f]/.test(query))throw Error('invalid_query');
 if(signal?.aborted)throw Error('cancelled');
 const child=launch();let next=0,pending='';let size=0;
 const requests=new Map<number,{resolve:(value:any)=>void;reject:(reason:Error)=>void}>();
 const fail=(reason:Error)=>{for(const wait of requests.values())wait.reject(reason);requests.clear();};
 child.on('error',()=>fail(Error('biomcp_unavailable')));
 child.on('exit',()=>fail(Error('biomcp_closed')));
 child.stdout.setEncoding('utf8');child.stderr.resume();
 child.stdout.on('data',(chunk:string)=>{
  size+=Buffer.byteLength(chunk);if(size>MAX_REPLY){fail(Error('biomcp_oversize'));child.kill();return;}
  pending+=chunk;
  for(;;){const end=pending.indexOf('\n');if(end<0)break;const line=pending.slice(0,end);pending=pending.slice(end+1);
   try{const response=JSON.parse(line);const waiter=requests.get(response.id);if(!waiter)continue;requests.delete(response.id);if(response.jsonrpc!=='2.0'||response.error)waiter.reject(Error('biomcp_protocol'));else waiter.resolve(response.result);}catch{fail(Error('biomcp_protocol'));child.kill();}
  }
 });
 const abort=()=>{fail(Error('cancelled'));child.kill();};signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(()=>{fail(Error('biomcp_timeout'));child.kill();},timeoutMs);
 function request(method:string,params:unknown){return new Promise<any>((resolve,reject)=>{const id=++next;requests.set(id,{resolve,reject});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n',error=>{if(error){requests.delete(id);reject(Error('biomcp_closed'));}});});}
 try{
  const initialized=await request('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'doctor-opus-hub',version:'1'}});
  if(!['2025-03-26','2024-11-05','2025-06-18'].includes(initialized?.protocolVersion)||!initialized.capabilities?.tools)throw Error('biomcp_protocol');
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const listed=await request('tools/list',{});const tool=listed.tools?.find((value:any)=>value.name==='search');
  if(tool?.annotations?.readOnlyHint!==true||!tool.inputSchema?.properties?.source?.enum?.includes('europepmc'))throw Error('biomcp_protocol');
  const answer=await request('tools/call',{name:'search',arguments:{entity:'article',keyword:[query.trim()],source:'europepmc',limit:5,json:true}});
  if(answer?.isError)throw Error('biomcp_upstream');
  return answer;
 }finally{
  clearTimeout(timer);signal?.removeEventListener('abort',abort);child.stdin.end();child.kill();
  const force=setTimeout(()=>child.kill('SIGKILL'),300);force.unref();child.once('exit',()=>clearTimeout(force));
 }
}
export async function searchHubBioMcp(query:string,signal?:AbortSignal){
 const runtime=await hubBioMcpRuntime();if(!runtime)throw Error('biomcp_not_installed');
 // Provider credentials, LLM keys and user-specified commands are not inherited.
 return callHubBioMcp(query,()=>spawn(runtime.binary,['--no-cache','--disable-sources','commercial-restricted','serve'],{cwd:resolve(process.cwd(),'.runtime/hub-biomcp'),env:{NODE_ENV:process.env.NODE_ENV,PATH:process.env.PATH??'/usr/bin:/bin',TMPDIR:process.env.TMPDIR??'/tmp'},stdio:'pipe'}),signal);
}

/** Normalize only identified literature metadata; no automatic full-text retrieval. */
export function hubBioMcpReferences(payload:unknown):Reference[]{
 const envelope=payload as any;
 const text=envelope?.content?.find((block:any)=>block.type==='text')?.text;
 const data=envelope?.structuredContent??(typeof text==='string'?JSON.parse(text):null);
 if(envelope?.isError||data?.source_plan?.candidate_sources?.join(',')!=='europepmc'||data?.source_plan?.enrichment_sources?.length!==0||data?.semantic_scholar_enabled!==false)throw Error('biomcp_source_boundary');
 const rows=data?.results;
 if(!Array.isArray(rows)||rows.length>5)throw Error('biomcp_result_format');
 const result:Reference[]=[];
 for(const row of rows.slice(0,5)){
  const title=typeof row.title==='string'?row.title.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,600):'';
  const pmid=String(row.pmid??'');const pmcid=String(row.pmcid??'');
  const doi=typeof row.doi==='string'?row.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').trim():'';
  const url=/^\d{1,12}$/.test(pmid)?'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/':/^PMC\d+$/.test(pmcid)?'https://europepmc.org/articles/'+pmcid:/^10\.\d{4,9}\/\S{1,200}$/.test(doi)?'https://doi.org/'+doi:'';
  if(!title||!url||row.source!=='europepmc'||row.is_retracted===true)throw Error('biomcp_result_format');
  const year=String(row.year??row.pub_year??row.publication_year??(typeof row.date==='string'?row.date.slice(0,4):''));
  result.push({id:url,url,title,source:'europepmc',...(/^\d{4}$/.test(year)?{year}:{}),...(/^\d{1,12}$/.test(pmid)?{pmid}:{}),...(doi?{doi}:{})});
 }
 return result;
}
