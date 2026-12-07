import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,persistCaseAutosave,persistCaseDraft,persistCompletedClinicalAnalysis} from './casebook.ts';
import {readVaultCaseById,writeVaultCase} from './local-vault.ts';
import {createPortableCaseFile,restorePortableCaseFile,portableCaseFileNeedsPassword,PortableCaseCollisionError} from './portable-case-file.ts';
import {clearCaseTransfers,isActiveCase,standaloneHref} from './case-session.ts';
import {conduct} from './conductor.ts';

test('closed and trashed cases reject stale autosaves, module returns and late completed analysis',async()=>{
 for(const lifecycle of ['closed','trash'] as const){
  const value={...newCase(),context:'Synthetic case A',files:[{name:'synthetic-ecg.txt',text:'SYNTHETIC ECG ONLY',sha256:'a'.repeat(64)}]};
  const other={...newCase(),context:'Synthetic unrelated case B'};
  await persistCase(value);await persistCase(other);
  const inactive={...value,...(lifecycle==='closed'?{status:'closed' as const}:{deletedAt:new Date().toISOString()}),updated:new Date(Date.now()+1).toISOString()};
  await persistCase(inactive,false,true);
  assert.equal(isActiveCase(await readVaultCaseById(value.id)),false);
  assert.equal(await persistCaseAutosave({...value,updated:new Date(Date.now()+5).toISOString()}),false);
  assert.equal(await persistCaseDraft(value.id,{question:'stale',note:'',decision:'',tab:'analysis'}),false);
  await assert.rejects(()=>persistCase({...value,context:'stale return'}),/case_not_active/);
  await assert.rejects(()=>writeVaultCase({...value,context:'stale write from another tab'}),/case_not_active/);
  const result=conduct({text:'Synthetic response'});
  await assert.rejects(()=>persistCompletedClinicalAnalysis(value,{id:'late',at:value.created,context:value.context,result},{question:'',note:'',decision:'',tab:'analysis'}),/case_not_active/);
  assert.deepEqual(await readVaultCaseById(value.id),inactive);
  assert.deepEqual(await readVaultCaseById(other.id),other);
 }
});
test('password-free portable file roundtrip preserves files, history and drafts without touching another case',async()=>{
 const value={...newCase(),context:'Synthetic export',files:[{name:'SYNTHETIC.txt',text:'SYNTHETIC ONLY'}],workspaceDraft:{question:'Unsent synthetic question',note:'Note',decision:'Plan',tab:'analysis'}};
 await writeVaultCase(value);
 const archive=await createPortableCaseFile(value.id);
 assert.equal(portableCaseFileNeedsPassword(archive),false);
 assert.ok(archive.includes('SYNTHETIC.txt'));
 await assert.rejects(()=>restorePortableCaseFile(archive),PortableCaseCollisionError);
 const copy=await restorePortableCaseFile(archive,'','copy');
 assert.notEqual(copy.id,value.id);
 assert.deepEqual((await readVaultCaseById(copy.id))?.files,value.files);
 assert.deepEqual((await readVaultCaseById(copy.id))?.workspaceDraft,value.workspaceDraft);
 assert.deepEqual(await readVaultCaseById(value.id),value);
 await assert.rejects(()=>restorePortableCaseFile(JSON.stringify({schema:'doctor-opus-single-case/plain-v1',value:{id:'broken-with-valid-envelope-length-only'}})),/повреждено/);
 await writeVaultCase(value,true);await restorePortableCaseFile(archive);
 assert.deepEqual(JSON.parse(JSON.stringify(await readVaultCaseById(value.id))),JSON.parse(JSON.stringify(value)));
});
class MemoryStorage implements Storage{
 map=new Map<string,string>();get length(){return this.map.size;}clear(){this.map.clear();}getItem(k:string){return this.map.get(k)??null;}setItem(k:string,v:string){this.map.set(k,v);}removeItem(k:string){this.map.delete(k);}key(i:number){return [...this.map.keys()][i]??null;}
}
test('detaching a case clears its pending handoffs and phone connection while preserving other cases and library preferences',()=>{
 const s=new MemoryStorage();
 s.setItem('doctor-opus-copilot-consult-v1',JSON.stringify({caseId:'case-a',text:'Old case question'}));
 s.setItem('consilium-guideline-topic-v1',JSON.stringify({caseId:'case-b',topic:'Independent topic'}));
 s.setItem('concilium-phone-session:case-a',JSON.stringify({token:'synthetic-token-a'}));
 s.setItem('concilium-phone-since:synthetic-token-a','5');
 s.setItem('concilium-phone-session:case-b',JSON.stringify({token:'synthetic-token-b'}));
 s.setItem('concilium-ui-language','en');s.setItem('library','Synthetic book');
 clearCaseTransfers(s,'case-a');
 assert.equal(s.getItem('doctor-opus-copilot-consult-v1'),null);
 assert.equal(s.getItem('concilium-phone-session:case-a'),null);assert.equal(s.getItem('concilium-phone-since:synthetic-token-a'),null);
 assert.ok(s.getItem('consilium-guideline-topic-v1'));assert.ok(s.getItem('concilium-phone-session:case-b'));
 assert.equal(s.getItem('concilium-ui-language'),'en');assert.equal(s.getItem('library'),'Synthetic book');
 clearCaseTransfers(s);assert.equal(s.getItem('consilium-guideline-topic-v1'),null);
 assert.equal(standaloneHref('http://127.0.0.1:3207/images?case=case-a&returnCase=case-a&material=old&locale=fr'),'/images?locale=fr');
});

test('a book question starts without the preceding patient discussion unless continuity is explicitly selected',async()=>{
 const {workbenchRequestText}=await import('./workbench-context.ts');
 const prior=conduct({text:'SYNTHETIC ECG AND HEPATITIS'});prior.clinicalDraft='generated';prior.draft.summary='SYNTHETIC ECG AND HEPATITIS';
 const question='What does this book say about tularemia?';
 assert.equal(workbenchRequestText(question,prior),question);
 assert.equal(workbenchRequestText(question,prior,false),question);
 assert.match(workbenchRequestText(question,prior,true),/SYNTHETIC ECG AND HEPATITIS/);
});
