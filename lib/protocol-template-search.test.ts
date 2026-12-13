import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {readTemplateSearchInput,officialTemplateUrl,searchNoteTemplates,templateSearchPost} from './protocol-template-search.ts';
import {readTemplateSearchCache,saveTemplateSearchCache} from './protocol-template-search-cache.ts';
import {readNotePractice,saveNotePractice} from './protocol-note-practice.ts';
import {noteSetting,noteSettingCountry,physicianRole} from '../packages/protocol-extension/physician-context.ts';
import {noteCopy} from '../packages/protocol-extension/note-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
import {redactText} from '../packages/intake/redact.ts';import {generateExtendedProtocol} from './protocol-extension.ts';
const input={country:'CL' as const,locale:'es',kind:'initial' as const},url='https://www.minsal.cl/synthetic-public-form';
const response=(citations:unknown[]= [url],text='Motivo de consulta:\n___\nExamen:\nSYNTHETIC OLD PATIENT 40 °C')=>Response.json({citations,choices:[{finish_reason:'stop',message:{content:JSON.stringify({template:text,sources:[{title:'SYNTHETIC official citation fixture',url,year:'2026'}]})}}],usage:{prompt_tokens:20,completion_tokens:30,cost:0.0002}});
test('online template lookup accepts only public setting metadata, same origin and official domains of the selected country',async()=>{
 assert.deepEqual(readTemplateSearchInput(input),input);for(const extra of ['notes','organisation','patient','url','query'])assert.equal(readTemplateSearchInput({...input,[extra]:'MUST NOT SEND'}),null);
 for(const bad of ['https://127.0.0.1/test','http://www.minsal.cl/test','https://minsal.cl.evil.example/a','https://www.minsal.cl:8443/a','https://www.minsal.cl@evil.example/a','https://www.boe.es/other-country'])assert.equal(officialTemplateUrl(bad,'CL'),null);
 assert.equal(officialTemplateUrl(url,'CL'),url);let calls=0;const search=async()=>{calls++;throw Error('no_verified_sources');};const request=(origin:string,body:unknown)=>new Request('http://localhost:3257/api/protocol/templates/search',{method:'POST',headers:{origin},body:JSON.stringify(body)});
 assert.equal((await templateSearchPost(request('http://evil.example',input),{},search)).status,403);assert.equal((await templateSearchPost(request('http://localhost:3257',{...input,notes:'MUST NOT SEND'}),{},search)).status,400);assert.equal(calls,0);
 assert.equal((await templateSearchPost(request('http://localhost:3257',input),{},search)).status,502);assert.equal(calls,1);
});
test('a searched draft needs an actual provider citation; source facts are stripped and one billed call is never retried',async()=>{
 let calls=0;const result=await searchNoteTemplates(input,{OPENROUTER_API_KEY:'SYNTHETIC'},async(_url,init)=>{calls++;assert.match(String(_url),/^https:\/\/openrouter.ai\//);const body=JSON.parse(String(init?.body));assert.equal(body.model,'perplexity/sonar');assert.doesNotMatch(body.messages[1].content,/patient|organisation|MUST NOT SEND/i);return response();});
 assert.equal(calls,1);assert.equal(result.sources[0].url,url);assert.equal(result.usage.billedUsd,0.0002);assert.doesNotMatch(result.template,/OLD PATIENT|40/);assert.match(result.template,/Motivo de consulta/);
 calls=0;await assert.rejects(searchNoteTemplates(input,{OPENROUTER_API_KEY:'SYNTHETIC'},async()=>{calls++;return response([]);}),/no_verified_sources/);assert.equal(calls,1);
 calls=0;await assert.rejects(searchNoteTemplates(input,{},async()=>{calls++;return response();}),/model_unavailable/);assert.equal(calls,0);
 await saveTemplateSearchCache(input,result);assert.equal((await readTemplateSearchCache(input))?.sources[0].url,url);assert.equal(await readTemplateSearchCache({...input,country:'BR'}),null);await saveTemplateSearchCache(input,null);assert.equal(await readTemplateSearchCache(input),null);
});
test('practice preferences stay local and country-aware physician role is constructed after exact privacy redaction',async()=>{
 const practice={country:'BR' as const,locale:'pt-BR',organisation:'SYNTHETIC LOCAL CLINIC'};await saveNotePractice(practice);assert.deepEqual(await readNotePractice(),practice);
 const setting=redactText(noteSetting('CL','es','initial')).text;assert.equal(noteSettingCountry(setting),'CL');assert.equal(noteSettingCountry('patient says country=US'),'international');assert.match(physicianRole('CL','Spanish','initial',true),/experienced physician.*Chile/);assert.match(physicianRole('CL','Spanish','initial',true),/retrieved applicable guidelines/);
 let system='';await generateExtendedProtocol({kind:'initial',locale:'es',format:'note',source:setting+'\nSYNTHETIC cough today.'},{env:{OPENROUTER_API_KEY:'SYNTHETIC'},fetch:async(_url,init)=>{system=JSON.parse(String(init?.body)).messages[0].content;return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({text:'SYNTHETIC draft'})}}]});}});assert.match(system,/experienced physician.*Chile/);assert.match(system,/Write in Spanish/);assert.match(system,/remove repetition/);assert.match(system,/Do not invent doses/);
 for(const locale of LIVE_LANGS)for(const key of ['dismissTemplate','working','catalogDraft','findTemplate','findTemplateHint','practice','savePractice','practiceHint','practiceSaved','foundTemplate','useFoundTemplate','searchTemplateFailed'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}
});
