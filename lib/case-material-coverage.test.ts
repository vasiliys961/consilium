import test from 'node:test';import assert from 'node:assert/strict';
import {newCase,type Analysis} from './casebook.ts';import {conduct} from './conductor.ts';import {caseTurnPlan} from './case-turn.ts';
import {materialCoverage,visibleMaterialState,sourceMatches,appendDecisionProposal} from './case-material-coverage.ts';
import {caseDialogueCopy} from './case-dialogue-ux-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
async function fixture(){const value=newCase();value.files=[{name:'same.txt',sha256:'a'.repeat(64),text:'SYNTHETIC source A'},{name:'same.txt',sha256:'b'.repeat(64),text:'SYNTHETIC source B'}];const versions=(await caseTurnPlan(value)).versions;const result=conduct({text:'SYNTHETIC UI fixture',files:value.files});const analysis:Analysis={id:'test-response',at:value.created,context:'SYNTHETIC',materialVersions:versions,result};return {value,versions,analysis};}
test('coverage binds processed and unassessed files by exact ID despite identical names',async()=>{
 const {value,versions,analysis}=await fixture();const [a,b]=analysis.result.ledger;assert.ok(a&&b);a.clientId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';a.status='read';b.clientId='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';b.status='not_assessed';
 analysis.result.draft.studyReports=[{source:'material-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.txt',modality:'document',description:[{label:'SYNTHETIC',text:'Description A'}],conclusion:'No clinical claim',limitations:['UI fixture']}];
 const rows=materialCoverage(value,analysis,versions);assert.equal(rows[0].state,'processed');assert.equal(rows[1].state,'notRead');assert.match(rows[0].description,/Description A/);assert.doesNotMatch(rows[1].description,/Description A/);
 assert.equal(sourceMatches(value.files[0],'same.txt',value.files),false);
});
test('a replacement, changed mask or changed frame never inherits the old report',async()=>{
 const {value,analysis}=await fixture();analysis.result.draft.studyReports=[{source:'same.txt',modality:'document',description:[{label:'SYNTHETIC',text:'Old description'}],conclusion:'fixture',limitations:[]}];
 for(const change of [{sha256:'c'.repeat(64)},{masks:[{x:0,y:0,width:2,height:2}]},{frames:[{time:0,image:'data:image/png;base64,AAAA'}]}]){const next={...value,files:[{...value.files[0],...change},value.files[1]]};const row=materialCoverage(next,analysis,(await caseTurnPlan(next)).versions)[0];assert.equal(row.state,'newMaterial');assert.equal(row.description,'');}
});
test('selected is not synonymous with read; excluded files and unprocessed references stay distinct',async()=>{
 const {value,analysis}=await fixture();analysis.result.ledger=[];const rows=materialCoverage(value,analysis,(await caseTurnPlan(value)).versions);assert.equal(rows[0].state,'submitted');
 value.files[0]={...value.files[0],includeInAnalysis:false};const next=materialCoverage(value,analysis,(await caseTurnPlan(value)).versions);assert.equal(next[0].state,'excluded');assert.equal(next[1].state,'submitted');
 value.library=[{name:'SYNTHETIC-reference.txt',sha256:'c'.repeat(64),text:'SYNTHETIC excerpt'}];const reference=materialCoverage(value,analysis,(await caseTurnPlan(value)).versions).at(-1)!;assert.equal(reference.group,'references');assert.equal(reference.state,'newMaterial');
});
test('adding a proposal preserves physician edits and repeated clicks do not duplicate unchanged text',()=>{
 const original='SYNTHETIC physician wording\nDo not replace this.';const merged=appendDecisionProposal(original,'SYNTHETIC model suggestion');assert.ok(merged.startsWith(original));assert.equal(appendDecisionProposal(merged,'SYNTHETIC model suggestion'),merged);assert.equal(appendDecisionProposal(original,' '),original);
 for(const language of LIVE_LANGS)for(const key of ['preview','supportedFormats','materialsHint','coverage','submitted','processed','notRead','nextRequest','unknownVersion','brief','detailed','useDecision'] as const){assert.ok(caseDialogueCopy(language,key));if(language!=='ru')assert.doesNotMatch(caseDialogueCopy(language,key),/[а-яё]/i);}
});

test('re-enabled B is queued even when the legacy pending list misses it; unread B after a failed run is not promised an automatic retry',async()=>{
 const {value,analysis}=await fixture();value.files[1].includeInAnalysis=false;
 analysis.result.clinicalDraft='generated';analysis.materialVersions=(await caseTurnPlan(value)).versions;
 analysis.result.ledger=[{...analysis.result.ledger[0],clientId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',status:'read'}];value.analyses=[analysis];
 value.files[1].includeInAnalysis=true;let plan=await caseTurnPlan(value);assert.deepEqual(plan.files,[value.files[1]]);
 let rows=materialCoverage(value,analysis,plan.versions);assert.equal(rows[0].state,'processed');assert.equal(rows[1].state,'newMaterial');
 const failed:Analysis={id:'SYNTHETIC-failed',at:value.updated,context:'SYNTHETIC unfinished run',materialVersions:plan.versions,result:conduct({text:'SYNTHETIC'})};
 failed.result.clinicalDraft='unavailable';failed.result.ledger=[{...analysis.result.ledger[0],source:'material-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.txt',clientId:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',status:'not_assessed'}];value.analyses.unshift(failed);
 plan=await caseTurnPlan(value);assert.equal(plan.mode,'discussion');assert.deepEqual(plan.files,[]);rows=materialCoverage(value,failed,plan.versions);assert.equal(rows[1].state,'notRead');assert.equal(rows[1].description,'');
});

test('unknown imported history and a pending plan never claim a new or processed version',async()=>{
 const {value,analysis,versions}=await fixture();delete analysis.materialVersions;delete analysis.materialsKey;
 let row=materialCoverage(value,analysis,versions)[0];assert.equal(row.state,'unknownVersion');assert.equal(row.description,'');
 analysis.materialVersions={files:[],references:[]};row=materialCoverage(value,analysis,versions)[0];assert.equal(row.state,'newMaterial');
 assert.equal(visibleMaterialState(value.files[0],undefined,false,true),'unknownVersion');
 assert.equal(visibleMaterialState(value.files[0],'newMaterial',false,true),'unknownVersion');
 assert.equal(visibleMaterialState(value.files[0],'newMaterial',true,true),'newMaterial');
 assert.equal(visibleMaterialState(value.files[0],undefined,true,false),'newMaterial');
 assert.equal(visibleMaterialState(value.files[0],'processed',false,true),'processed');
 assert.equal(visibleMaterialState(value.files[0],'notRead',false,true),'notRead');
 assert.equal(visibleMaterialState({...value.files[0],includeInAnalysis:false},undefined,false,true),'excluded');
});
