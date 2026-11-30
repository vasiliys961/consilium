import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,caseAnalysisInput,caseSignature,protocolSource,persistStructuredProtocol,exportCase,type Analysis} from './casebook.ts';
import {readVaultCaseById} from './local-vault.ts';
import {stagePhysicianQuestion,commitClinicalAnalysis,preservePendingQuestion} from './case-result-commit.ts';
import {analyzeCase} from './analyze-case.ts';
import {generateProtocol,protocolHeadings} from '../packages/protocol/generate.ts';
import {MODELS} from './cost.ts';

/** Real application functions and persistence; only the provider transport is substituted. */
test('clinical journey retains material, both questions and answers, and a source-bound document in its original case',async()=>{
 const value=newCase(),other=newCase();
 value.context='Synthetic software fixture, no patient. Examination not supplied.';
 value.question='Review supplied findings';
 value.files=[{name:'synthetic-note.txt',sha256:'a'.repeat(64),text:'Synthetic source: examination not supplied.'}];
 value.events=[{id:'physician-note',at:value.created,kind:'note',text:'Original physician observation'}];
 await persistCase(value);await persistCase(other);
 const env={OPENROUTER_API_KEY:'offline-only'};
 const models:string[]=[];const prompts:string[]=[];
 const provider=(label:string):typeof fetch=>async(url,init)=>{
  assert.match(String(url),/^https:\/\/openrouter.ai\//);
  const body=JSON.parse(String(init?.body));models.push(body.model);prompts.push(JSON.stringify(body.messages));
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({summary:label,statements:[],report:{problem:'Synthetic fixture'}})}}],usage:{prompt_tokens:10,completion_tokens:20}});
 };
 const draft={question:'',note:'Retain this unsubmitted physician note',decision:'',tab:'analysis'};
 try{
  const material=caseAnalysisInput(value);
  const result=await analyzeCase({text:material.text,files:material.files,task:'clinical',locale:'en',externalSearch:false},{env,fetch:provider('INITIAL_SYNTHETIC_REVIEW')});
  assert.equal(result.clinicalDraft,'generated');assert.equal(result.voices.length,0);
  const first:Analysis={id:'initial',at:new Date().toISOString(),context:material.text,question:value.question,inputSignature:caseSignature(value),result};
  const committed=await commitClinicalAnalysis(value,first,draft);assert.equal(committed.stored,true);
  const followUp='Clarify which examination data remain unknown';
  await preservePendingQuestion(committed.value,followUp,draft.note,'');
  const pending=(await readVaultCaseById(value.id))!;assert.equal(pending.workspaceDraft?.question,followUp);
  const staged=stagePhysicianQuestion(pending,followUp);
  const input=caseAnalysisInput(staged);
  const secondResult=await analyzeCase({text:input.text,files:input.files,task:'clinical',locale:'en',externalSearch:false},{env,fetch:provider('FOLLOWUP_SYNTHETIC_REVIEW')});
  const second:Analysis={id:'follow-up',at:new Date().toISOString(),context:input.text,question:followUp,inputSignature:caseSignature(staged),result:secondResult};
  assert.equal((await commitClinicalAnalysis(staged,second,draft)).stored,true);
  const latest=(await readVaultCaseById(value.id))!;const source=protocolSource(latest);
  assert.match(source,/FOLLOWUP_SYNTHETIC_REVIEW/);assert.match(source,/Clarify which examination data remain unknown/);
  const generated=await generateProtocol({kind:'encounter',source,locale:'en',mode:'from-analysis',sourceAnalysisId:second.id},{env,fetch:async(url,init)=>{
   assert.match(String(url),/^https:\/\/openrouter.ai\//);const body=JSON.parse(String(init?.body));
   assert.match(JSON.stringify(body.messages),/FOLLOWUP_SYNTHETIC_REVIEW/);
   return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({sections:protocolHeadings('encounter').map(id=>({id,title:id,text:'Not supplied. Synthetic document for software testing.'}))})}}],usage:{prompt_tokens:10,completion_tokens:20}});
  }});
  assert.ok(generated);await persistStructuredProtocol(value.id,generated.document);
  const reopened=(await readVaultCaseById(value.id))!;
  assert.deepEqual(reopened.analyses.map(row=>row.id),['follow-up','initial']);
  assert.equal(reopened.protocols?.[0].sourceAnalysisId,'follow-up');assert.deepEqual(reopened.files,value.files);
  assert.equal(reopened.events[0].text,'Original physician observation');assert.equal(reopened.events.filter(row=>row.kind==='question').length,1);
  assert.equal(reopened.workspaceDraft?.note,draft.note);assert.equal(reopened.workspaceDraft?.question,'');
  assert.match(exportCase(reopened),/INITIAL_SYNTHETIC_REVIEW/);assert.match(exportCase(reopened),/FOLLOWUP_SYNTHETIC_REVIEW/);
  assert.ok(models.every(model=>model===MODELS.sonnet));assert.ok(prompts.some(prompt=>prompt.includes('Synthetic source')));
  assert.equal((await readVaultCaseById(other.id))?.analyses.length,0);
 }finally{await persistCase(value,true);await persistCase(other,true);}
});
