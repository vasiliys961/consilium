import test from 'node:test';import assert from 'node:assert/strict';
import {newCase,caseSignature} from './casebook.ts';import {conduct} from './conductor.ts';
import {caseTurnPlan,caseDiscussionInput} from './case-turn.ts';
import {caseComposerReady,chronologicalAnalyses,selectedDiscussionFocus,caseUsageSummary} from './case-dialogue-ui.ts';
import {hasCaseAnalysisInput} from './case-followup.ts';import {caseDialogueCopy} from './case-dialogue-ux-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
function sample(){const value=newCase();value.context='SYNTHETIC UI ONLY. No patient. No model.';return value;}
async function answered(){const value=sample(),input=conduct({text:value.context});input.clinicalDraft='generated';input.draft.summary='SYNTHETIC FIRST RESPONSE · NO MODEL CALL';const versions=(await caseTurnPlan(value)).versions;value.analyses=[{id:'first',at:value.created,clinicalContext:value.context,context:value.context,inputSignature:caseSignature(value),materialVersions:versions,materialsKey:JSON.stringify(['auto',[],[]]),result:input}];return value;}
test('text alone enables the first run; later questions, sources and observations enable only the next turn',async()=>{
 const empty=newCase();assert.equal(caseComposerReady(empty),false);assert.equal(caseComposerReady(empty,'SYNTHETIC question only'),true);assert.equal(caseComposerReady(sample()),true);
 const value=await answered();assert.equal(caseComposerReady(value),false);assert.equal(caseComposerReady(value,'SYNTHETIC next question'),true);assert.equal(caseComposerReady(value,'','SYNTHETIC new observation'),true);
 const book={name:'SYNTHETIC guide.txt',sha256:'a'.repeat(64),text:'SYNTHETIC source'};value.library=[book];assert.equal(caseComposerReady(value),true);assert.equal((await caseTurnPlan(value)).mode,'materials');assert.equal(hasCaseAnalysisInput({...empty,library:[book]}),true);
 value.library=[];value.files=[{name:'SYNTHETIC new.txt',sha256:'b'.repeat(64),text:'SYNTHETIC new file'}];assert.equal(caseComposerReady(value),true);assert.equal((await caseTurnPlan(value)).files.length,1);
});
test('history order grows downward without mutating stored reverse chronology; selected reply stays a provisional focus in the reviewed delta',async()=>{
 const value=await answered();value.analyses.unshift({...structuredClone(value.analyses[0]),id:'second',result:{...structuredClone(value.analyses[0].result),draft:{...value.analyses[0].result.draft,summary:'SYNTHETIC SECOND RESPONSE · NO MODEL CALL'}}});
 assert.deepEqual(chronologicalAnalyses(value.analyses).map(item=>item.id),['first','second']);assert.equal(value.analyses[0].id,'second');
 const focus=selectedDiscussionFocus(value,['first']);assert.match(focus,/FIRST RESPONSE/);assert.doesNotMatch(focus,/SECOND RESPONSE/);assert.match(focus,/provisional/);
 const turn=await caseTurnPlan(value);const input=caseDiscussionInput(value,turn.versions,{question:'SYNTHETIC clarify first response',focus});assert.match(input.newTurnText,/FIRST RESPONSE/);assert.equal(turn.files.length,0);assert.equal(turn.mode,'discussion');assert.equal(value.analyses.length,2);
});
test('usage distinguishes provider receipts from estimates and speech with unknown cost',async()=>{
 const value=await answered();value.analyses[0].result.cost={totalUsd:.4,credits:1,steps:[],calls:[{model:'fixture',inputTokens:1,outputTokens:1,durationMs:1,status:'received',usd:.1,billingSource:'openrouter'},{model:'fixture',inputTokens:1,outputTokens:1,durationMs:1,status:'received',usd:.3,billingSource:'estimate'}]};value.speechReceipts=[{id:'s1',at:value.created,model:'fixture-stt',costUsd:.002},{id:'s2',at:value.created,model:'fixture-stt',costUsd:null}];const usage=caseUsageSummary(value);assert.equal(usage.billed,.10200000000000001);assert.equal(usage.estimated,.3);assert.equal(usage.unknown,1);
 for(const language of LIVE_LANGS)for(const key of ['next','focus','ready','voiceConsent','formatDecision','costs'] as const){assert.ok(caseDialogueCopy(language,key));if(language!=='ru')assert.doesNotMatch(caseDialogueCopy(language,key),/[а-яё]/i);}
});

test('imported material versions use the actual next-turn plan rather than a missing legacy materials key',async()=>{
 const value=await answered();value.files=[{name:'SYNTHETIC source.txt',sha256:'a'.repeat(64),text:'SYNTHETIC only'}];
 value.analyses[0].materialVersions=(await caseTurnPlan(value)).versions;value.analyses[0].inputSignature=caseSignature(value);delete value.analyses[0].materialsKey;
 let plan=await caseTurnPlan(value);assert.equal(plan.mode,'discussion');assert.equal(caseComposerReady(value,'','',plan),false);
 value.files.push({name:'SYNTHETIC new.txt',sha256:'b'.repeat(64),text:'SYNTHETIC new'});plan=await caseTurnPlan(value);assert.equal(plan.mode,'materials');assert.equal(caseComposerReady(value,'','',plan),true);
 value.files.pop();value.files[0].masks=[{x:0,y:0,width:2,height:2}];plan=await caseTurnPlan(value);assert.equal(plan.mode,'materials');assert.equal(caseComposerReady(value,'','',plan),true);
});
