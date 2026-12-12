import test from 'node:test';import assert from 'node:assert/strict';
import {newCase,caseAnalysisInput,caseSignature,type ClinicalCase} from './casebook.ts';import {conduct} from './conductor.ts';
import {caseTurnPlan,caseDiscussionInput,retainedCaseReferences} from './case-turn.ts';
const file=(hash='a')=>({name:'same.dcm',sha256:hash.repeat(64),binary:'SYNTHETIC DICOM'});
function record():ClinicalCase{const value=newCase();value.context='SYNTHETIC documented observations';value.files=[file()];return value;}
function remember(value:ClinicalCase){const input=caseAnalysisInput(value,false,true);value.analyses.unshift({id:crypto.randomUUID(),at:value.updated,context:input.text,materialsKey:input.materialsKey,result:conduct({text:'SYNTHETIC'})});}
test('legacy case history answers a new question without sending unchanged or previously unread DICOM again',async()=>{
 const value=record();assert.equal((await caseTurnPlan(value)).mode,'analysis');remember(value);value.question='Why did this differ?';
 const follow=await caseTurnPlan(value);assert.equal(follow.mode,'discussion');assert.equal(follow.files.length,0);assert.equal(follow.references.length,0);
 const forced=await caseTurnPlan(value,true);assert.equal(forced.mode,'analysis');assert.equal(forced.files.length,1);
});
test('one new file, changed mask or replacement routes only that version, retaining the old case history',async()=>{
 const value=record();remember(value);value.files.push({...file('b'),name:'new.dcm'});
 assert.deepEqual((await caseTurnPlan(value)).files.map(file=>file.sha256),['b'.repeat(64)]);assert.equal((await caseTurnPlan(value)).mode,'materials');
 value.files.pop();value.files[0]={...value.files[0],masks:[{x:0,y:0,width:1,height:1}]};assert.equal((await caseTurnPlan(value)).files.length,1);
 value.files=[file('c')];assert.equal((await caseTurnPlan(value)).files[0].sha256,'c'.repeat(64));
});
test('hashless legacy content and selected video frames are versioned by content, never filename alone',async()=>{
 const value=newCase();value.files=[{name:'legacy.txt',text:'SYNTHETIC original'}];const first=await caseTurnPlan(value);remember(value);value.analyses[0].materialVersions=first.versions;assert.equal((await caseTurnPlan(value)).mode,'discussion');
 value.files[0].text='SYNTHETIC changed';assert.equal((await caseTurnPlan(value)).mode,'materials');
 value.files=[{...file(),name:'clip.mp4',frames:[{time:1,image:'first'}]}];const clip=await caseTurnPlan(value);remember(value);value.analyses[0].materialVersions=clip.versions;assert.equal((await caseTurnPlan(value)).mode,'discussion');value.files[0].frames=[{time:2,image:'second'}];assert.equal((await caseTurnPlan(value)).mode,'materials');
});
test('prior structured clinical reasoning remains available after a short discussion answer',async()=>{
 const value=record();remember(value);value.analyses[0].result.clinicalDraft='generated';value.analyses[0].result.draft.report={problem:'SYNTHETIC retained structured hypothesis',facts:[],differential:[],investigations:[],management:[],questions:[],limitations:[],followUp:[]};
 value.analyses.unshift({...value.analyses[0],id:'dialogue',execution:'discussion',result:{...conduct({text:'SYNTHETIC'}),clinicalDraft:'generated',draft:{status:'unsigned',summary:'SYNTHETIC short answer',statements:[]}}});
 assert.match(caseDiscussionInput(value,(await caseTurnPlan(value)).versions).text,/retained structured hypothesis/);
});
test('source-bound observations survive a discussion but never transfer to a replaced same-name study',async()=>{
 const value=record();remember(value);value.analyses[0].result.ledger=[{...conduct({files:[file()]}).ledger[0],source:'ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm',status:'read'}];value.analyses[0].result.visualReadings=[{source:'ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm',status:'read',seen:['SYNTHETIC frame A'],reading:'SYNTHETIC observation A'}];
 assert.match(caseDiscussionInput(value,(await caseTurnPlan(value)).versions).text,/SYNTHETIC observation A/);
 value.files=[file('b')];const context=caseDiscussionInput(value,(await caseTurnPlan(value)).versions).text;assert.doesNotMatch(context,/SYNTHETIC observation A/);assert.match(context,/UNBOUND HISTORICAL SOURCES/);
});
test('retained reference passages contain no page images and disabled sources are not silently restored',()=>{
 const value=record();remember(value);const source={title:'SYNTHETIC book',passageId:'library:book:page1',chapter:'страница PDF 1',excerpt:'SYNTHETIC extracted dose unavailable',shelf:'local' as const,url:null,retrieved:'2026-12-11',license:null,country:null,pmid:null,journal:null,year:null,pdf:null,edition:null,page:null};value.analyses[0].result.citations=[source];
 assert.equal(retainedCaseReferences(value)[0].text,source.excerpt);assert.equal(retainedCaseReferences(value)[0].image,undefined);
 value.library=[{name:'book.pdf',image:'SENSITIVE PIXELS NEVER FOR DISCUSSION',includeInAnalysis:false,librarySource:{documentId:'book',chunkId:'page1',title:source.title,page:1}}];assert.equal(retainedCaseReferences(value).length,0);
});

test('manual removal in an earlier approved copy is preserved; legacy history never resends original local text or old questions',async()=>{
 const value=record();value.context='PRIVATE UNREVIEWED ORIGINAL Elara Voss';value.question='PRIVATE OLD QUESTION Lantern Avenue';remember(value);value.analyses[0].clinicalContext=value.context;value.analyses[0].question=value.question;value.analyses[0].result.draft.summary='SYNTHETIC returned safe observation';
 const legacy=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'Please clarify the saved observation'}).text;
 assert.doesNotMatch(legacy,/Elara Voss|Lantern Avenue|PRIVATE UNREVIEWED ORIGINAL/);assert.match(legacy,/SYNTHETIC returned safe observation/);
 value.analyses[0].approvedText='EXACT PHYSICIAN-REVIEWED COPY with identifiers removed';
 const reviewed=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'Clarify'}).text;
 assert.match(reviewed,/EXACT PHYSICIAN-REVIEWED COPY/);assert.doesNotMatch(reviewed,/Elara Voss|Lantern Avenue/);
 value.context='SYNTHETIC genuinely new physician text';assert.match(caseDiscussionInput(value,(await caseTurnPlan(value)).versions).text,/genuinely new physician text/);
});

test('editing the original clinical note requires review of the new text, while a follow-up question alone does not',async()=>{
 const value=record();remember(value);value.analyses[0].clinicalContext=value.context;assert.equal((await caseTurnPlan(value)).mode,'discussion');value.context+=' New physician fact';const changed=await caseTurnPlan(value);assert.equal(changed.mode,'materials');assert.equal(changed.files.length,0);
});

test('new medication text and saved physician decisions enter context without restoring the unchanged original note',async()=>{
 const value=record();value.currentMedications='SYNTHETIC old list';remember(value);value.analyses[0].inputSignature=caseSignature(value);value.analyses[0].clinicalContext=value.context;value.analyses[0].observationSnapshot=[];
 value.currentMedications='SYNTHETIC updated list';assert.equal((await caseTurnPlan(value)).mode,'materials');
 value.events.push({id:'new-decision',at:'2999-01-01T00:00:00Z',kind:'decision',text:'SYNTHETIC new physician plan'});
 const context=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'Clarify'}).text;assert.match(context,/updated list/);assert.match(context,/new physician plan/);assert.doesNotMatch(context,/SYNTHETIC old list/);
});


test('reused abstracts deduplicate by stable URL despite added passage IDs and redacted titles; distinct excerpts retain locators',()=>{
 const value=record();remember(value);const source={title:'SYNTHETIC original title',url:'https://example.org/guide',abstract:'SYNTHETIC original abstract',shelf:'local' as const,retrieved:'2026-12-11',license:null,country:null,pmid:null,journal:null,year:null,pdf:null,edition:null,chapter:null,page:null};
 value.analyses[0].result.citations=[{...source,title:'[name] title',abstract:'SYNTHETIC cleaned abstract',passageId:'reference:encoded',chapter:'Abstract only; full text not read'},source,{...source,abstract:undefined,excerpt:'SYNTHETIC page A',chapter:'Page 1'},{...source,abstract:undefined,excerpt:'SYNTHETIC page B',chapter:'Page 2'}];
 const retained=retainedCaseReferences(value);assert.equal(retained.length,3);assert.equal(retained[0].text,'SYNTHETIC cleaned abstract');assert.deepEqual(retained.slice(1).map(f=>f.referenceSource?.locator),['Page 1','Page 2']);
});


test('twenty discussion turns keep one approved baseline and one copy of each response and source reading',async()=>{
 const value=record();remember(value);value.analyses[0].approvedText='APPROVED BASELINE '+ 'SYNTHETIC '.repeat(1500);value.analyses[0].clinicalContext=value.context;value.analyses[0].result.draft.summary='UNIQUE_INITIAL_REPLY';
 value.analyses[0].result.ledger=[{...conduct({files:[file()]}).ledger[0],source:'ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm',status:'read',reason:'UNIQUE_SAVED_READING'}];
 for(let index=0;index<20;index++){
  const text=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'UNIQUE_QUESTION_'+index+';'}).text;
  assert.ok(text.startsWith('NEW PHYSICIAN QUESTION: UNIQUE_QUESTION_'+index+';'));assert.equal(text.split('APPROVED BASELINE').length-1,1);assert.equal(text.split('UNIQUE_INITIAL_REPLY').length-1,1);assert.equal(text.split('UNIQUE_SAVED_READING').length-1,1);assert.ok(text.length<30000);
  for(let old=0;old<index;old++){assert.equal(text.split('UNIQUE_REPLY_'+old+';').length-1,1);assert.equal(text.split('UNIQUE_QUESTION_'+old+';').length-1,1);}
  const result=conduct({text:'SYNTHETIC'});result.draft.summary='UNIQUE_REPLY_'+index+';';result.clinicalDraft='generated';
  value.analyses.unshift({id:crypto.randomUUID(),at:value.updated,clinicalContext:value.context,execution:'discussion',context:text,approvedText:text,materialVersions:(await caseTurnPlan(value)).versions,result});
 }
});


test('manual deletion from a previously reviewed historical reading survives serialization and subsequent discussion',async()=>{
 const value=record();remember(value);value.analyses[0].result.ledger=[{...conduct({files:[file()]}).ledger[0],source:'ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm',reason:'PRIVATE_MANUALLY_REMOVED_READING'}];
 value.analyses.unshift({id:crypto.randomUUID(),at:value.updated,context:'Reviewed safe text',approvedText:'Reviewed safe text',clinicalContext:value.context,execution:'discussion',materialVersions:(await caseTurnPlan(value)).versions,result:{...conduct({text:'SYNTHETIC'}),clinicalDraft:'generated'}});
 const reopened=JSON.parse(JSON.stringify(value)) as ClinicalCase;
 const text=caseDiscussionInput(reopened,(await caseTurnPlan(reopened)).versions,{question:'Clarify safe history'}).text;assert.match(text,/Reviewed safe text/);assert.doesNotMatch(text,/PRIVATE_MANUALLY_REMOVED_READING/);
});


test('a follow-up refers to a previously processed local file by its source-bound outgoing name',async()=>{
 const value=record();remember(value);const safe='ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm';value.analyses[0].result.ledger=[{...conduct({files:[file()]}).ledger[0],source:safe}];
 const input=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'Clarify same.dcm without reading it again'});assert.ok(input.text.startsWith('NEW PHYSICIAN QUESTION: Clarify '+safe));assert.doesNotMatch(input.text,/same\.dcm/);assert.match(input.text,/same attachments renamed for privacy/);
 value.files=[file('b')];const changed=caseDiscussionInput(value,(await caseTurnPlan(value)).versions,{question:'Clarify same.dcm'});assert.ok(changed.text.startsWith('NEW PHYSICIAN QUESTION: Clarify same.dcm'));
});

test('two same-name sources keep independent readings and a local-name question cannot silently choose the first',async()=>{
 const value=record();value.files.push(file('b'));remember(value);const first='ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm',second='ct-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.dcm';
 value.analyses[0].result.ledger=value.files.map((f,i)=>({...conduct({files:[f]}).ledger[0],source:i?second:first,status:'read'}));value.analyses[0].result.visualReadings=[{source:first,status:'read',seen:[],reading:'UNIQUE_FINDING_A'},{source:second,status:'read',seen:[],reading:'UNIQUE_FINDING_B'}];
 const turn=await caseTurnPlan(value);assert.equal(turn.mode,'discussion');const next=caseDiscussionInput(value,turn.versions,{question:'Clarify same.dcm'});assert.ok(next.text.startsWith('NEW PHYSICIAN QUESTION: Clarify same.dcm'));assert.match(next.newTurnText,/AMBIGUOUS ATTACHMENT NAME/);assert.doesNotMatch(next.newTurnText,/CURRENT ATTACHMENT IDENTITY/);assert.match(next.text,/UNIQUE_FINDING_A/);assert.match(next.text,/UNIQUE_FINDING_B/);
});
test('a changed mask versions the current frame and never reuses its earlier study report',async()=>{
 const value=record();value.files[0].image='SYNTHETIC_IMAGE';const oldInput=caseAnalysisInput(value,false,true);remember(value);const source='ct-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.dcm';
 const reading={source,status:'read' as const,seen:['SYNTHETIC original frame'],reading:'OLD_FRAME_READING'};value.analyses[0].result.visualReadings=[reading];value.analyses[0].result.ledger=[{...conduct({files:value.files}).ledger[0],source,status:'read'}];value.analyses[0].visualEvidence=oldInput.visualEvidence([reading]);value.analyses[0].result.draft.studyReports=[{source,modality:'CT',description:[{label:'Image',text:'OLD_FRAME_DESCRIPTION'}],conclusion:'OLD_FRAME_CONCLUSION',limitations:[]}];
 assert.equal(caseAnalysisInput(value,false,true).reusedStudyReports.length,1);
 value.files[0].masks=[{x:0,y:0,width:3,height:3}];const reopened=JSON.parse(JSON.stringify(value)) as ClinicalCase;const turn=await caseTurnPlan(reopened);assert.equal(turn.mode,'materials');assert.equal(turn.files.length,1);const next=caseAnalysisInput(reopened,false,true);assert.equal(next.files.length,1);assert.equal(next.reusedStudyReports.length,0);const discussion=caseDiscussionInput(reopened,turn.versions,{question:'Evaluate the changed frame'}).text;assert.match(discussion,/UNBOUND HISTORICAL SOURCES/);assert.doesNotMatch(discussion,/OLD_FRAME_READING|OLD_FRAME_DESCRIPTION|OLD_FRAME_CONCLUSION/);assert.equal(reopened.analyses[0].result.draft.studyReports?.[0].conclusion,'OLD_FRAME_CONCLUSION');
});
