import test from 'node:test';import assert from 'node:assert/strict';
import {CASE_DISCUSSION_PURPOSE,isCaseDiscussionBody} from './case-discussion-privacy.ts';import {signPrivacy,verifyPrivacy} from './privacy-ticket.ts';
import {preparePrivacy} from './privacy-prepare.ts';import {requestAnalysis} from './analysis-stream.ts';import {analyzeCase} from './analyze-case.ts';import {conduct,type ConductInput} from './conductor.ts';
const body:ConductInput={caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',execution:'discussion',text:'Вопрос врача: что это?\n\nSYNTHETIC prior observations: tests were unavailable. PRIOR DISCUSSION: provisional findings, not a new image.',files:[],referenceFiles:[],externalSearch:false,consilium:false,secondOpinion:false,task:'interpret',locale:'en',analysisMode:'training'};
test('the no-modal route rejects original files, pixels, audio, extra searches and council, before a provider can be called',()=>{
 assert.equal(isCaseDiscussionBody(body),true);
 for(const changed of [{text:'data:image/png;base64,SECRET'},{files:[{name:'ct.dcm',binary:'secret'}]},{referenceFiles:[{name:'book.jpg',image:'pixels',text:'text'}]},{referenceFiles:[{name:'book.txt',text:'text',binary:'secret'}]},{speech:{audio:'secret'}},{externalSearch:true},{consilium:true},{secondOpinion:true},{task:'management'},{equipment:{name:'fake'}}])assert.equal(isCaseDiscussionBody({...body,...changed} as ConductInput),false);
 const prepared={...body};const ticket=signPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body:prepared});assert.equal(verifyPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body:prepared},ticket),true);assert.equal(verifyPrivacy(prepared,ticket),false);assert.equal(verifyPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body:{...prepared,text:'tampered'}},ticket),false);
});
test('text discussion uses local preparation and one final provider request, without privacy modal, OCR or source search',async()=>{
 let modal=0;const previous=Object.getOwnPropertyDescriptor(globalThis,'window');Object.defineProperty(globalThis,'window',{configurable:true,value:{dispatchEvent(){modal++;throw Error('modal must not open');}}});
 const paths:string[]=[];let provider=0;
 try{const result=await requestAnalysis(body,{fetch:async(input,init)=>{
  paths.push(String(input));const sent=JSON.parse(String(init?.body));
  if(input==='/api/privacy/prepare'){assert.equal(sent.purpose,CASE_DISCUSSION_PURPOSE);const prepared=await preparePrivacy(sent.body);return Response.json({body:prepared.body,token:signPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body:prepared.body})});}
  assert.equal(input,'/api/v1/cases');const {privacy,...prepared}=sent;assert.ok(verifyPrivacy({purpose:CASE_DISCUSSION_PURPOSE,body:prepared},privacy.token));
  return Response.json(await analyzeCase(prepared,{env:{OPENROUTER_API_KEY:'synthetic'},reviewed:true,readWords:async()=>{throw Error('OCR must not run');},fetch:async(url)=>{provider++;assert.match(String(url),/openrouter/);return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:'SYNTHETIC direct discussion answer based on retained results, no new file reading.',statements:[]})}}]});}}));
 }});assert.equal(result.clinicalDraft,'generated');assert.equal(provider,1);assert.equal(modal,0);assert.deepEqual(paths,['/api/privacy/prepare','/api/v1/cases']);assert.equal(result.retrieval?.externalSearch,false);
 }finally{if(previous)Object.defineProperty(globalThis,'window',previous);else Reflect.deleteProperty(globalThis,'window');}
});
test('retained full-text excerpts remain excerpts through privacy review, not abstracts or new study observations',async()=>{
 const prepared=await preparePrivacy({...body,referenceFiles:[{name:'saved.txt',text:'SYNTHETIC source passage',referenceSource:{title:'SYNTHETIC guide',url:'https://example.org/guide',kind:'excerpt',locator:'Chapter 2'}}]});assert.equal(prepared.body.referenceFiles?.[0].referenceSource?.kind,'excerpt');assert.equal(isCaseDiscussionBody(prepared.body),true);
});
