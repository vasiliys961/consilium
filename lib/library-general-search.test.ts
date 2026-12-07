import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {saveDocument,deleteDocument,searchLibraryLocalWithMeta} from './library-db.ts';
import {retrieveLibraryEvidence} from './library-retrieval.ts';
import {planLibrarySearch} from './library-search-plan.ts';
import {readLibrarySearchPlan,plannedLibraryQuery} from './library-search-intent.ts';
import {approveLibrarySearchPlan,verifiedLibrarySearchPlan,readLibrarySearchRequest} from './library-search-approval.ts';
import {signPrivacy} from './privacy-ticket.ts';
import {CHAT_TEXT_PURPOSE} from './privacy-chat.ts';
import {libraryTopicMatches} from './library-query.ts';
import {answerLibrary} from './library-answer.ts';

const examples=[
 {query:'лечение аспергиллёза',terms:['аспергиллёз','aspergillosis','aspergillus infection'],source:'Aspergillosis. SYNTHETIC source entry; no medical advice.'},
 {query:'лечение синдрома Гийена Барре',terms:['синдром Гийена Барре','Guillain Barre syndrome','Guillain-Barré syndrome'],source:'Guillain-Barré syndrome. SYNTHETIC source entry; no medical advice.'},
 {query:'лечение болезни кошачьих царапин',terms:['болезнь кошачьих царапин','cat scratch disease','cat-scratch disease','Bartonella henselae'],source:'Cat-scratch disease (Bartonella henselae). SYNTHETIC source entry.'},
 {query:'лечение системной красной волчанки',terms:['системная красная волчанка','systemic lupus erythematosus','SLE'],source:'Systemic lupus erythematosus (SLE). SYNTHETIC source entry.'},
 {query:'лечение рассеянного склероза',terms:['рассеянный склероз','multiple sclerosis'],source:'Multiple sclerosis. SYNTHETIC source entry.'},
 {query:'противопоказания к люмбальной пункции',terms:['люмбальная пункция','lumbar puncture'],source:'Lumbar puncture: contraindications. SYNTHETIC source entry.'},
 {query:'кашель при приёме ингибитора АПФ',terms:['кашель при приёме ингибитора АПФ','ACE inhibitor associated cough','ACE inhibitor cough'],source:'ACE inhibitor cough. SYNTHETIC source entry.'},
];
test('arbitrary clinical subjects and procedures are understood without extending a disease allowlist',async()=>{
 const id=crypto.randomUUID();
 await saveDocument({id,name:'Synthetic general medicine handbook.pdf',size:10,uploaded_at:'2026',chunksCount:examples.length+2},[
  ...examples.map((item,index)=>({pageId:index+1,content:item.source})),
  {pageId:90,content:'HCV treatment therapy. '+('Treatment of hepatitis C. '.repeat(30))},
  {pageId:91,content:'ECG rhythm strip. Generic treatment considerations.'},
 ]);
 try{
  for(const [index,item] of examples.entries()){
   let calls=0;
   const result=await planLibrarySearch(item.query,'ru',{OPENROUTER_API_KEY:'synthetic'},async(_url,init)=>{
    calls++;const body=JSON.parse(String(init?.body));
    assert.match(body.messages[0].content,/arbitrary diseases/);assert.match(body.messages[0].content,/without inferring a diagnosis/);
    assert.match(body.messages[0].content,/not medical advice/);assert.ok(!JSON.stringify(body).includes('HCV treatment therapy'));
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({subjects:[item.terms],keywords:['treatment']})}}],usage:{prompt_tokens:100,completion_tokens:40}});
   });
   assert.equal(calls,1);
   const evidence=await retrieveLibraryEvidence(item.query,{documentId:id,images:false,searchPlan:result.plan});
   assert.deepEqual(evidence.files.map(file=>file.librarySource?.page),[index+1],item.query);
   assert.doesNotMatch(JSON.stringify(evidence.files),/HCV treatment|ECG rhythm/);
   assert.ok(libraryTopicMatches(item.source,plannedLibraryQuery(item.query,result.plan)));
  }
 }finally{await deleteDocument(id);}
});
test('query plans cannot be swapped between cases/questions, forged or used to approve patient files',()=>{
 const question=examples[0].query,plan={subjects:[examples[0].terms],keywords:['treatment']};
 const approved=approveLibrarySearchPlan(question,plan);
 assert.deepEqual(verifiedLibrarySearchPlan(approved,question),plan);
 assert.equal(verifiedLibrarySearchPlan(approved,examples[3].query),undefined);
 assert.equal(verifiedLibrarySearchPlan({...approved,plan:{subjects:[['hepatitis']],keywords:[]}},question),undefined);
 assert.equal(readLibrarySearchRequest({reviewed:{text:question}}),null);
 const body={text:question,locale:'ru',externalSearch:false,retain:false};
 const reviewed={...body,privacy:{consent:true,token:signPrivacy({purpose:CHAT_TEXT_PURPOSE,body})}};
 assert.equal(readLibrarySearchRequest({reviewed})?.text,question);
 assert.equal(readLibrarySearchRequest({reviewed:{...reviewed,text:'different'}}),null);
 assert.equal(readLibrarySearchRequest({reviewed:{...reviewed,files:[{name:'patient.pdf'}]}}),null);
});
test('generic actions do not become subjects, planner failures do not cause retries, and absent topics stay empty',async()=>{
 assert.equal(readLibrarySearchPlan(JSON.stringify({subjects:[['treatment','therapy']],keywords:[]})),null);
 assert.deepEqual(readLibrarySearchPlan(JSON.stringify({subjects:[],keywords:[]})),{subjects:[],keywords:[]});
 let calls=0;await assert.rejects(()=>planLibrarySearch('unknown subject','en',{OPENROUTER_API_KEY:'synthetic'},async()=>{calls++;return Response.json({error:'provider'}, {status:503});}),/search_plan_failed/);assert.equal(calls,1);
 const id=crypto.randomUUID();await saveDocument({id,name:'Synthetic limited book.pdf',size:10,uploaded_at:'2026',chunksCount:1},[{pageId:1,content:'HCV treatment.'}]);
 try{assert.deepEqual((await retrieveLibraryEvidence('unavailable disorder',{documentId:id,images:false,searchPlan:{subjects:[['unavailable disorder','zzzxnonexisting']],keywords:['treatment']}})).files,[]);}
 finally{await deleteDocument(id);}
});
test('semantic candidates can be found before literal matching, while weak cosine matches are not inflated into relevance',async()=>{
 const id=crypto.randomUUID();
 try{
  await saveDocument({id,name:'Synthetic semantic book.pdf',size:10,uploaded_at:'2026',chunksCount:3},[
   {pageId:1,content:'Unrelated HCV treatment.',embedding:new Float32Array([.6,.8])},
   {pageId:2,content:'English paragraph with a translated clinical subject.',embedding:new Float32Array([.97,.24])},
   {pageId:3,content:'Unrelated ECG treatment.',embedding:new Float32Array([.5,.86])},
  ]);
  const query='произвольная клиническая тема';
  const hits=await searchLibraryLocalWithMeta(query,5,id,true,query,undefined,async()=>new Float32Array([1,0]));
  assert.deepEqual(hits.map(hit=>hit.pageId),[2]);assert.equal(hits[0].topicMatch,'semantic');
  const low=await searchLibraryLocalWithMeta(query,5,id,true,query,undefined,async()=>new Float32Array([.7,0]));
  assert.deepEqual(low,[]);
 }finally{await deleteDocument(id);}
});
test('book answer accepts a verified general search subject in another language and retains the actual source page',async()=>{
 const item=examples[3],plan={subjects:[item.terms],keywords:['treatment']};let calls=0;
 const result=await answerLibrary({text:item.query,locale:'ru',referenceFiles:[{name:'source.txt',text:item.source,librarySource:{documentId:'book',chunkId:'page-4',title:'Synthetic handbook',page:4}}]}, {OPENROUTER_API_KEY:'synthetic'},async()=>{calls++;return Response.json({choices:[{message:{content:JSON.stringify({answer:'Synthetic source statement [1].',status:'answered',usedSources:[1]})}}]});},plan);
 assert.equal(calls,1);assert.equal(result.sources[0].page,4);
});

test('an interpreted subject cannot be overridden by a highly similar unrelated page',async()=>{
 const id=crypto.randomUUID();
 await saveDocument({id,name:'Synthetic distractors.pdf',size:10,uploaded_at:'2026',chunksCount:3},[
  {pageId:1,content:'Aspergillosis. Synthetic reference entry.',embedding:new Float32Array([.6,.8])},
  {pageId:2,content:'HCV treatment and an ECG.',embedding:new Float32Array([.99,.1])},
  {pageId:3,content:'Unrelated cardiac care.',embedding:new Float32Array([.5,.86])},
 ]);
 try{
  const evidence=await retrieveLibraryEvidence('лечение аспергиллёза',{documentId:id,images:false,searchPlan:{subjects:[['аспергиллёз','aspergillosis']],keywords:['treatment']},semanticQuery:async()=>new Float32Array([1,0])});
  assert.deepEqual(evidence.files.map(file=>file.librarySource?.page),[1]);
 }finally{await deleteDocument(id);}
});
test('subject matching normalizes Latin accents and punctuation, preserves Cyrillic and supports non-spaced source text',()=>{
 assert.ok(libraryTopicMatches('Guillain–Barré syndrome',plannedLibraryQuery('query',{subjects:[['Guillain Barre syndrome']],keywords:[]})));
 assert.ok(libraryTopicMatches('全身性エリテマトーデスの診療',plannedLibraryQuery('query',{subjects:[['全身性エリテマトーデス']],keywords:[]})));
 assert.ok(libraryTopicMatches('治疗系统性红斑狼疮的指南',plannedLibraryQuery('query',{subjects:[['系统性红斑狼疮']],keywords:[]})));
 assert.ok(libraryTopicMatches('Аспергиллёз',plannedLibraryQuery('query',{subjects:[['аспергиллёз']],keywords:[]})));
});
