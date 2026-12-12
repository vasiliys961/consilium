import test from 'node:test';import assert from 'node:assert/strict';
import {workbenchText} from './workbench-text-intake.ts';import {CASE_FILE_LIMIT} from './case-material-limits.ts';import {traceCsv,inspectEcg} from '../packages/ecg/inspect.ts';
test('a ten-second 12-lead CSV larger than 200 KB retains every sample and its explicit time scale',async()=>{
 const header='time_s,I,II,III,aVR,aVL,aVF,V1,V2,V3,V4,V5,V6';
 const rows=Array.from({length:5000},(_,i)=>[(i/500).toFixed(3),...Array.from({length:12},(_,j)=>Math.sin(i/40+j).toFixed(6))].join(','));
 const content=[header,...rows].join('\n'),file=new File([content],'SYNTHETIC-ECG.csv',{type:'text/csv'});assert.ok(file.size>200_000);
 const text=await workbenchText(file);assert.equal(text,content);const trace=traceCsv(text!);assert.ok(trace);assert.equal(trace.leads.I.length,5000);assert.ok(Math.abs(trace.samplingRate!-500)<.001);assert.equal(inspectEcg({name:file.name,text:text!})?.status,'read');
});
test('oversized signals are never read partially and unrelated large text keeps its existing bound',async()=>{
 let reads=0;const input={name:'SYNTHETIC.csv',type:'text/csv',size:CASE_FILE_LIMIT+1,text:async()=>{reads++;return 'not read';}};
 assert.equal(await workbenchText(input),null);assert.equal(reads,0);assert.equal(await workbenchText({...input,name:'SYNTHETIC.txt',size:200_001}),null);assert.equal(reads,0);
 assert.equal(await workbenchText({...input,name:'SYNTHETIC.xml',size:500_000}), 'not read');assert.equal(reads,1);
});
