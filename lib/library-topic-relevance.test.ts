import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {saveDocument,deleteDocument,searchLibraryLocalWithMeta} from './library-db.ts';
import {retrieveLibraryEvidence} from './library-retrieval.ts';
import {saveBookVisualPage} from './library-visual-db.ts';
import {VISUAL_INDEX_VERSION,visualQueryText} from './visual-embeddings.ts';
import {libraryQueryPlan,libraryTopicMatches} from './library-query.ts';
import {answerLibrary} from './library-answer.ts';

async function books(includeSubject=true){
 const sanford=crypto.randomUUID(),ecg=crypto.randomUUID();
 await saveDocument({id:sanford,name:'SYNTHETIC Sanford antimicrobial handbook.pdf',size:10,uploaded_at:'2026',chunksCount:4},[
  {pageId:203,content:'TABLE 14F - HCV TREATMENT REGIMENS AND RESPONSE. '+('Treatment therapy recommendations for chronic HCV. '.repeat(60))},
  {pageId:7,content:'TABLE OF CONTENTS\nAntimicrobial treatment 4\nTularemia 42\nHCV treatment 197'},
  {pageId:8,content:'Treatment options for other infections. Antimicrobial therapy.'},
  ...(includeSubject?[{pageId:42,content:'Tularemia (Francisella tularensis). Treatment: SYNTHETIC PLACEHOLDER, no clinical recommendation. Verify the table footnotes.'}]:[]),
 ]);
 await saveDocument({id:ecg,name:'SYNTHETIC ECG Masters Collection.pdf',size:10,uploaded_at:'2026',chunksCount:1},[
  {pageId:132,content:'ECG rhythm strip. Treatment of an unrelated arrhythmia.'},
 ]);
 await saveBookVisualPage(ecg,[{id:ecg+'_visual_132_page',documentId:ecg,pageId:132,regionId:'page',bounds:[0,0,1,1],embedding:new Int8Array([127,0]),caption:'',version:VISUAL_INDEX_VERSION}],new Map(),644,true);
 if(includeSubject)await saveBookVisualPage(sanford,[{id:sanford+'_visual_42_page',documentId:sanford,pageId:42,regionId:'page',bounds:[0,0,1,1],embedding:new Int8Array([0,127]),caption:'',version:VISUAL_INDEX_VERSION}],new Map(),261,true);
 return {sanford,ecg,cleanup:async()=>{await deleteDocument(sanford);await deleteDocument(ecg);}};
}

test('Russian tularemia query finds its English entry, excluding HCV, contents and a high-scoring ECG image',async()=>{
 const fixture=await books();
 try{
  const query='лечение туляремии';
  const direct=await searchLibraryLocalWithMeta(query,10);
  assert.deepEqual(direct.map(hit=>[hit.documentId,hit.pageId]),[[fixture.sanford,42]]);
  let visualQuery='';
  const result=await retrieveLibraryEvidence(query,{images:false,visualQuery:async text=>{visualQuery=text;return new Float32Array([1,0]);}});
  assert.equal(visualQuery,query,'visual search must not be seeded with unrelated text hits');
  assert.deepEqual(result.hits.map(hit=>[hit.documentId,hit.pageId]),[[fixture.sanford,42]]);
  assert.equal(result.files.length,1);assert.match(result.files[0].text!,/tularensis/);
  assert.doesNotMatch(JSON.stringify(result.files),/HCV|rhythm strip|TABLE OF CONTENTS/);
 }finally{await fixture.cleanup();}
});
test('no tularemia entry produces no automatic excerpts, even if treatment and ECG visual matches are abundant',async()=>{
 const fixture=await books(false);
 try{
  assert.deepEqual(await searchLibraryLocalWithMeta('лечение туляремии',10),[]);
  assert.deepEqual((await retrieveLibraryEvidence('лечение туляремии',{images:false,visualQuery:async()=>new Float32Array([1,0])})).files,[]);
  assert.deepEqual(await searchLibraryLocalWithMeta('лечение qznonexistentdisease',10),[]);
  assert.deepEqual(await searchLibraryLocalWithMeta('treatment',10),[],'a generic task is not a clinical subject');
 }finally{await fixture.cleanup();}
});
test('old case context and an explicitly wrong book cannot override the current library subject',async()=>{
 const fixture=await books();
 try{
  const results=await retrieveLibraryEvidence('лечение туляремии',{context:'Chronic hepatitis C. ECG arrhythmia. Treatment therapy.',images:false});
  assert.deepEqual(results.hits.map(hit=>[hit.documentId,hit.pageId]),[[fixture.sanford,42]]);
  assert.deepEqual((await retrieveLibraryEvidence('лечение туляремии',{documentId:fixture.ecg,images:false,visualQuery:async()=>new Float32Array([1,0])})).files,[]);
 }finally{await fixture.cleanup();}
});
test('topic matching supports inflections and synonyms without treating task words as evidence',()=>{
 for(const query of ['лечение туляремии','терапия туляремии','Tularemia treatment','tularaemia therapy','Francisella tularensis']){
  const plan=libraryQueryPlan(query);
  assert.ok(libraryTopicMatches('TULAREMIA (F. tularensis) — treatment table.',plan),query);
  assert.equal(libraryTopicMatches('HCV treatment regimens and response.',plan),false,query);
 }
 assert.equal(libraryTopicMatches('Brucellosis treatment.',libraryQueryPlan('лечение бруцеллёза')),true);
 assert.equal(libraryTopicMatches('Unrelated generic treatment.',libraryQueryPlan('unknownnewdisease treatment')),false);
 assert.match(visualQueryText('лечение туляремии'),/tularemia/);
 assert.equal(libraryTopicMatches('Multiple treatment options for HCV.',libraryQueryPlan('multiple sclerosis treatment')),false);
 assert.equal(libraryTopicMatches('Multiple sclerosis treatment.',libraryQueryPlan('multiple sclerosis treatment')),true);
});
test('book answer rejects clearly unrelated text before any provider request',async()=>{
 let calls=0;
 await assert.rejects(()=>answerLibrary({text:'лечение туляремии',referenceFiles:[{name:'hcv.txt',text:'HCV treatment regimens and response.',librarySource:{documentId:'sanford',chunkId:'p203',title:'Synthetic handbook',page:203}}]}, {OPENROUTER_API_KEY:'synthetic'},async()=>{calls++;throw Error('must not send');}),/unrelated_excerpts/);
 assert.equal(calls,0);
});

test('a subject entry below the text limit of a dense page is retained with its source anchor',async()=>{
 const id=crypto.randomUUID();
 try{
  await saveDocument({id,name:'Synthetic dense handbook.pdf',size:10,uploaded_at:'2026',chunksCount:11},[
   ...Array.from({length:10},()=>({pageId:42,content:'Unrelated treatment table introduction. '.repeat(30)})),
   {pageId:42,content:'Tularemia (Francisella tularensis). SYNTHETIC target entry at bottom of page.'},
  ]);
  const result=await retrieveLibraryEvidence('лечение туляремии',{documentId:id,images:false});
  assert.equal(result.files.length,1);assert.equal(result.files[0].librarySource?.page,42);
  assert.match(result.files[0].text!,/SYNTHETIC target entry/);
 }finally{await deleteDocument(id);}
});
