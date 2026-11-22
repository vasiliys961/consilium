import test from 'node:test';import assert from 'node:assert/strict';
import {saveCaseToolNote} from './case-tool-note.ts';import {newCase} from './casebook.ts';
import {planPhysicianTask,physicianTaskHref} from './physician-task-router.ts';
test('tool results append to the exact active case without losing its existing context or notes',async()=>{
 const target=newCase(),other=newCase();let saved:any;
 const next=await saveCaseToolNote(target.id,'calc-1','Synthetic result',{readCases:async()=>[other,target],persistCase:async value=>{saved=value;}});
 assert.equal(saved.id,target.id);assert.equal(next.events.at(-1)?.kind,'note');assert.equal(next.context,target.context);assert.equal(other.events.length,0);
 await assert.rejects(()=>saveCaseToolNote(target.id,'calc-2','Synthetic',{readCases:async()=>[{...target,status:'closed'}],persistCase:async()=>{throw Error('must not write');}}));
 let writes=0;await saveCaseToolNote(target.id,'calc-1','same',{readCases:async()=>[next],persistCase:async()=>{writes++;}});assert.equal(writes,0);
});
test('new modules have explicit free local navigation and keep case identity',()=>{
 assert.equal(planPhysicianTask('открой калькуляторы').steps[0]?.tool,'calculators');
 assert.equal(planPhysicianTask('поиск в PubMed').steps[0]?.tool,'references');
 assert.match(physicianTaskHref('calculators','case-a'),/^\/calculators\?case=case-a$/);
 assert.match(physicianTaskHref('references','case-b'),/^\/link-collection\?case=case-b$/);
});
