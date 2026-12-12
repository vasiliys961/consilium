import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import {callHubBioMcp,hubBioMcpReferences} from './hub-biomcp.ts';
import {pairHubDeviceBridge,receiveHubDeviceExport,HUB_BRIDGE_URL} from './hub-device-bridge.ts';
import {HUB_CONNECTION_COPY,hubConnectionText} from '../packages/intelligence-hub/connection-copy.ts';

const launch=(scenario='valid')=>()=>spawn(process.execPath,['--require',resolve('scripts/openrouter-only.cjs'),resolve('scripts/hub/mcp-fixture.mjs'),scenario],{stdio:'pipe'});
test('real stdio framing performs initialize/list/one whitelisted search and normalizes source metadata',async()=>{
 const response=await callHubBioMcp('spirometry $(untrusted shell text)',launch());
 const refs=hubBioMcpReferences(response);assert.equal(refs.length,1);assert.equal(refs[0].pmid,'12345678');assert.equal(refs[0].year,'2025');assert.equal(refs[0].title,'Synthetic spirometry literature record');assert.equal(refs[0].url,'https://pubmed.ncbi.nlm.nih.gov/12345678/');
});
test('MCP errors, oversize output, cancellation, timeout and credentials stop without another tool call',async()=>{
 await assert.rejects(()=>callHubBioMcp('spirometry',launch('tool-error')),/biomcp_upstream/);
 await assert.rejects(()=>callHubBioMcp('spirometry',launch('oversize')),/biomcp_oversize/);
 await assert.rejects(()=>callHubBioMcp('spirometry',launch('timeout'),undefined,40),/biomcp_timeout/);
 await assert.rejects(()=>callHubBioMcp('spirometry',launch(),AbortSignal.abort()),/cancelled/);
 await assert.rejects(()=>callHubBioMcp('hf_abcdefghijklmnop',()=>{throw Error('must not launch');}),/invalid_query/);
});
test('BioMCP cannot silently include another source, missing identity or a raw model-generated link',()=>{
 const wrap=(v:unknown)=>({content:[{type:'text',text:JSON.stringify(v)}]});
 const payload={source_plan:{candidate_sources:['europepmc'],enrichment_sources:[]},semantic_scholar_enabled:false,results:[{source:'europepmc',pmid:'12345678',title:'Synthetic record'}]};
 assert.throws(()=>hubBioMcpReferences(wrap({...payload,source_plan:{candidate_sources:['europepmc'],enrichment_sources:['semanticscholar']}})),/biomcp_source_boundary/);
 assert.throws(()=>hubBioMcpReferences(wrap({...payload,results:[{title:'invented',url:'https://invented.invalid'}]})),/biomcp_result_format/);
 assert.equal(hubBioMcpReferences(wrap({...payload,results:[]})).length,0);
});
test('device pairing uses a fixed local endpoint and temporary token, with no cookies',async()=>{
 const code='Q'.repeat(43),token='T'.repeat(43);
 const result=await pairHubDeviceBridge(code,new AbortController().signal,async(input,init)=>{
  assert.equal(String(input),HUB_BRIDGE_URL+'/pair');assert.equal(init?.credentials,'omit');assert.equal(JSON.parse(init?.body as string).code,code);
  return Response.json({token,expiresIn:900,version:'0.1.0'});
 });
 assert.equal(result.token,token);assert.ok(result.expires>Date.now());
 await assert.rejects(()=>pairHubDeviceBridge('invalid',new AbortController().signal,async()=>{throw Error('must not fetch');}),/invalid_pairing/);
});
test('device export keeps the captured case/model, verifies original bytes and refuses changed provenance',async()=>{
 const data=new TextEncoder().encode('Synthetic QA; not patient data.');
 const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const original={version:1,id:'synthetic-device-result',caseId:'case-a',family:'spirometry',model:'Synthetic QA model',createdAt:'2026-12-03T10:00:00Z',file:{name:'synthetic.txt',bytes:data.length,binary:Buffer.from(data).toString('base64'),sha256}};
 const response=(value:unknown)=>{const body=JSON.stringify(value);return new Response(body,{headers:{'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body))}});};
 const target={caseId:'case-a',family:'spirometry' as const,model:'Synthetic QA model',title:'Synthetic test export'};
 const session={token:'T'.repeat(43),expires:Date.now()+10000};
 const value=await receiveHubDeviceExport(session,target,new AbortController().signal,async(input,init)=>{
  assert.equal(String(input),HUB_BRIDGE_URL+'/pick');assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer '+session.token);assert.equal(JSON.parse(init?.body as string).caseId,'case-a');return response(original);
 });
 assert.equal(value.caseId,'case-a');assert.equal(value.serviceId,'device:spirometry');assert.equal(value.files[0].sha256,sha256);
 await assert.rejects(()=>receiveHubDeviceExport(session,target,new AbortController().signal,async()=>response({...original,caseId:'case-b'})),/bridge_wrong_case/);
 await assert.rejects(()=>receiveHubDeviceExport(session,target,new AbortController().signal,async()=>response({...original,file:{...original.file,sha256:'0'.repeat(64)}})),/hub_invalid_result/);
});
test('connection guidance has all ten translations with no Russian fallback',()=>{
 for(const key of Object.keys(HUB_CONNECTION_COPY) as (keyof typeof HUB_CONNECTION_COPY)[]){for(const locale of ['ru','en','es','fr','pt-BR','tr','ar','hi','id','zh-CN']){const text=hubConnectionText(locale,key);assert.ok(text.length>0);if(locale!=='ru')assert.doesNotMatch(text,/[А-Яа-яЁё]/);}}
});
