import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,readCases,reviseCaseEvent,caseAnalysisInput,type Analysis} from './casebook.ts';
import {caseAnalysisModel,hasCaseAnalysisInput,saveCaseFollowup,pendingObservations,observationSnapshot,latestCaseSummary} from './case-followup.ts';
import {commitClinicalAnalysis} from './case-result-commit.ts';
import {conduct} from './conductor.ts';
const editor={question:'',note:'',decision:'',tab:'followup'};
function outcome(id:string,value:ReturnType<typeof newCase>,success:boolean):Analysis{return {id,at:new Date().toISOString(),context:caseAnalysisInput(value).text,observationSnapshot:observationSnapshot(value),result:{...conduct({text:'SYNTHETIC ONLY'}),clinicalDraft:success?'generated':'unavailable',draft:{status:'unsigned',summary:success?'SYNTHETIC COMPLETE SUMMARY':'SYNTHETIC FAILED ATTEMPT',statements:[]}}};}
test('text-only Save, reload, failed attempt, retry and success consume exactly the assessed observation',async()=>{
 const initial=newCase();await persistCase(initial);const saved=await saveCaseFollowup({...initial,workspaceDraft:{...editor,note:'SYNTHETIC new observation'}},'SYNTHETIC new observation','observation-1');
 const reload=(await readCases()).find(value=>value.id===initial.id)!;assert.equal(reload.workspaceDraft?.note,'');assert.equal(reload.events.length,1);assert.equal(pendingObservations(reload).length,1);assert.match(caseAnalysisInput(reload).text,/SYNTHETIC new observation/);
 const failed=await commitClinicalAnalysis(reload,outcome('failure',reload,false),editor);assert.equal(pendingObservations(failed.value).length,1);assert.equal(latestCaseSummary(failed.value),null);
 const succeeded=await commitClinicalAnalysis(failed.value,outcome('success',failed.value,true),editor);assert.equal(pendingObservations(succeeded.value).length,0);assert.equal(succeeded.value.events.filter(event=>event.id==='observation-1').length,1);
 const repeated=await saveCaseFollowup(succeeded.value,'SYNTHETIC new observation','observation-1');assert.equal(repeated.events.length,1);
 const edited=reviseCaseEvent(repeated,'observation-1','SYNTHETIC corrected observation');assert.equal(pendingObservations(edited).length,1);assert.equal(latestCaseSummary({...edited,analyses:[outcome('new failure',edited,false),...edited.analyses]})?.previous,true);
 assert.equal(saved.id,reload.id);
});
test('an observation edited while an earlier request runs remains pending after its success',async()=>{
 const initial=newCase();await persistCase(initial);const saved=await saveCaseFollowup(initial,'SYNTHETIC original','observation-2');const entry=outcome('delayed',saved,true);const edited=reviseCaseEvent(saved,'observation-2','SYNTHETIC later correction');await persistCase(edited);const done=await commitClinicalAnalysis(saved,entry,editor);assert.equal(pendingObservations(done.value)[0]?.text,'SYNTHETIC later correction');
});
test('closed cases and stale snapshots refuse observation writes without overwriting current work',async()=>{
 const initial=newCase();await persistCase(initial);await persistCase({...initial,context:'SYNTHETIC concurrent data'});await assert.rejects(()=>saveCaseFollowup(initial,'SYNTHETIC note'),/case_followup_changed/);assert.equal((await readCases()).find(value=>value.id===initial.id)?.context,'SYNTHETIC concurrent data');await persistCase({...initial,status:'closed'});await assert.rejects(()=>saveCaseFollowup(initial,'SYNTHETIC note'),/case_not_active/);
});

test('clinical text alone enables an explicit analysis without requiring a file or separate question',()=>{const value=newCase();assert.equal(hasCaseAnalysisInput(value),false);assert.equal(hasCaseAnalysisInput({...value,context:'SYNTHETIC clinical observations only'}),true);assert.equal(hasCaseAnalysisInput(value,'','diagnostic goal'),true);});

test('per-case Haiku choice survives save/reopen and a late result preserves a newer model choice',async()=>{const original={...newCase(),analysisModel:'haiku' as const};await persistCase(original);const saved=await saveCaseFollowup(original,'SYNTHETIC model preference observation');const reopened=(await readCases()).find(value=>value.id===original.id)!;assert.equal(caseAnalysisModel(reopened),'haiku');assert.equal(caseAnalysisModel(newCase()),'sonnet');assert.equal(caseAnalysisModel({...reopened,analysisModel:'opus'},true),'haiku');await persistCase({...saved,analysisModel:'opus'});const result=await commitClinicalAnalysis(saved,outcome('preference-late-result',saved,true),editor);assert.equal(result.value.analysisModel,'opus');assert.equal(result.value.events.length,1);});
