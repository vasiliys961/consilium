import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,persistConsultationHandoff,caseAnalysisInput} from './casebook.ts';
import {readVaultCaseById,readVaultDraft,writeVaultDraft,createLocalVault,lockVault,openLocalVault,vaultDatabase,exportVault,restoreVault,readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
test('Consultation transfer separates question, replies and selected material, and deduplicates retries',async()=>{
 const c=newCase();await persistCase(c);
 const file={name:'synthetic.txt',text:'Fixture only',sha256:'a'.repeat(64)};
 const replies=[{question:'Synthetic question',text:'Synthetic reply; not a finding'}];
 await persistConsultationHandoff(c.id,'Follow-up question',replies,[file]);
 await persistConsultationHandoff(c.id,'Follow-up question',replies,[file]);
 const saved=(await readVaultCaseById(c.id))!;
 assert.equal(saved.question,'Follow-up question');assert.equal(saved.files.length,1);assert.equal(saved.events.length,2);
 assert.ok(saved.events.some(e=>e.kind==='note'&&e.text.includes('Synthetic reply')));
 assert.ok(!saved.question.includes('Synthetic reply'));
 await persistCase({...saved,status:'closed'},false,true);
 await assert.rejects(persistConsultationHandoff(c.id,'late',replies,[file]),/case_not_active/);
});
test('Independent draft survives reload, becomes encrypted when vault is enabled and respects lock',async()=>{
 await writeVaultDraft('consult-test',{question:'SYNTHETIC SENTINEL',files:[{name:'synthetic.txt'}]});
 assert.equal((await readVaultDraft<{question:string}>('consult-test'))?.question,'SYNTHETIC SENTINEL');
 await createLocalVault('synthetic-test-password-123');
 const db=await vaultDatabase();const raw=await new Promise<unknown>((resolve,reject)=>{const q=db.transaction('settings').objectStore('settings').get('draft:consult-test');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});db.close();
 assert.ok(!JSON.stringify(raw).includes('SYNTHETIC SENTINEL'));
 lockVault();await assert.rejects(readVaultDraft('consult-test'));
 await openLocalVault('synthetic-test-password-123');
 assert.equal((await readVaultDraft<{question:string}>('consult-test'))?.question,'SYNTHETIC SENTINEL');
});

test('Unchecked study and excerpt are excluded from the actual analysis input',()=>{
 const c=newCase();c.question='Synthetic question';
 c.files=[{name:'use.txt',text:'included fixture'},{name:'skip.txt',text:'excluded fixture',includeInAnalysis:false}];
 c.library=[{name:'skip-guide.txt',text:'excluded guideline',includeInAnalysis:false}];
 const input=caseAnalysisInput(c);
 assert.ok(!JSON.stringify(input).includes('excluded fixture'));
 assert.ok(!JSON.stringify(input).includes('excluded guideline'));
 assert.ok(JSON.stringify(input).includes('included fixture'));
});

test('Transfer into an existing case preserves its question and records the new question separately',async()=>{const c=newCase();c.question='Original question';await persistCase(c);await persistConsultationHandoff(c.id,'New consult question',[],[]);const saved=(await readVaultCaseById(c.id))!;assert.equal(saved.question,'Original question');assert.ok(saved.events.some(e=>e.kind==='question'&&e.text==='New consult question'));});

test('Encrypted backup includes independent drafts, preserves local work on restore and encrypts existing plaintext drafts',async()=>{
 await writeVaultDraft('backup-only',{text:'SYNTHETIC BACKUP DRAFT'});
 const backup=await exportVault();assert.ok(!backup.includes('SYNTHETIC BACKUP DRAFT'));
 lockVault();await new Promise<void>((resolve,reject)=>{const request=indexedDB.deleteDatabase('concilium-casebook-v1');request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);});
 await writeVaultDraft('consult-test',{question:'SYNTHETIC LOCAL WORK'});
 await restoreVault(backup,'synthetic-test-password-123');
 assert.equal((await readVaultDraft<{text:string}>('backup-only'))?.text,'SYNTHETIC BACKUP DRAFT');
 assert.equal((await readVaultDraft<{question:string}>('consult-test'))?.question,'SYNTHETIC LOCAL WORK');
 const db=await vaultDatabase();const raw=await new Promise<unknown>(resolve=>{const q=db.transaction('settings').objectStore('settings').getAll();q.onsuccess=()=>resolve(q.result);});db.close();assert.ok(!JSON.stringify(raw).includes('SYNTHETIC LOCAL WORK'));
 lockVault();await openLocalVault('synthetic-test-password-123');
 assert.equal((await readVaultDraft<{question:string}>('consult-test'))?.question,'SYNTHETIC LOCAL WORK');
});
test('Rapid draft writes retain the last submitted edit',async()=>{await Promise.all([writeVaultDraft('ordered',{n:1}),writeVaultDraft('ordered',{n:2}),writeVaultDraft('ordered',{n:3})]);assert.equal((await readVaultDraft<{n:number}>('ordered'))?.n,3);});

test('an older instrument tab cannot overwrite a newer draft, including encrypted records',async()=>{const name='instrument-version-check';const initial=await readVaultDraftVersioned(name);const version=await writeVaultDraftVersioned(name,{text:'new draft'},initial.revision);await assert.rejects(writeVaultDraftVersioned(name,{text:'stale tab'},initial.revision),/draft_changed_in_another_tab/);const current=await readVaultDraftVersioned<{text:string}>(name);assert.equal(current.revision,version);assert.equal(current.value?.text,'new draft');});


test('consult handoff retains training provenance and retrieved source links without duplicating the reply',async()=>{
 const c=newCase();await persistCase(c);
 const replies=[{question:'SYNTHETIC source check',text:'Provisional answer [1].',model:'anthropic/claude-haiku-5.5',sources:[{title:'Verified synthetic guideline record',url:'https://example.org/guideline',year:'2026'},{title:'Unsafe reference',url:'javascript:alert(1)',year:null}]}];
 await persistConsultationHandoff(c.id,'SYNTHETIC source check',replies,[]);await persistConsultationHandoff(c.id,'SYNTHETIC source check',replies,[]);
 const saved=(await readVaultCaseById(c.id))!;const notes=saved.events.filter(e=>e.kind==='note');assert.equal(notes.length,1);assert.match(notes[0].text,/Training response/);assert.match(notes[0].text,/https:\/\/example.org\/guideline/);assert.match(notes[0].text,/2026/);assert.doesNotMatch(notes[0].text,/javascript:/);assert.equal(saved.question,'SYNTHETIC source check');
});
