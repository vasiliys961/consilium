import test from 'node:test';
import assert from 'node:assert/strict';
import {workbenchResultDescription} from './workbench-context.ts';
import type {CaseResult} from './conductor.ts';
test('native study description localizes its heading and keeps training provenance separate from the question answer',()=>{
 const result={clinicalRoute:{mode:'training'},draft:{summary:'Answer to the question: HR 72.',studyReports:[{source:'synthetic.csv',description:[{label:'Rhythm',text:'Generated periodic waveform.'}],conclusion:'Provisional result.',limitations:[]}]}} as unknown as CaseResult;
 const text=workbenchResultDescription(result,'Conclusion','TRAINING · physician review');assert.ok(text.startsWith('TRAINING'));assert.match(text,/Conclusion/);assert.doesNotMatch(text,/Заключение/);assert.doesNotMatch(text,/Answer to the question/);assert.equal(result.draft.summary,'Answer to the question: HR 72.');
 assert.equal(workbenchResultDescription({...result,draft:{...result.draft,studyReports:[]}},'Conclusion','TRAINING'),result.draft.summary);
});
