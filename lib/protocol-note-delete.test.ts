import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {saveNoteDocument,readSavedNotes,deleteNoteDocument,deletedNoteKey,assertNoteNotDeleted} from './protocol-note-documents.ts';
import {readVaultDraftVersioned,writeVaultDraftVersioned,createLocalVault,openLocalVault,lockVault,rewriteVaultDrafts,readVaultCases} from './local-vault.ts';
import {persistExtensionVersions,readExtensionVersions} from './protocol-extension-versions.ts';
import {extensionDraftKey,type ExtensionState} from '../packages/protocol-extension/catalog.ts';
import {noteCopy} from '../packages/protocol-extension/note-copy.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
const state=():ExtensionState=>({version:1,kind:'initial',locale:'en',notes:'SYNTHETIC private source '+crypto.randomUUID(),transcript:'SYNTHETIC local transcript',document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:'en',sections:[{id:'free-note',title:'SYNTHETIC',text:'SYNTHETIC result'}]}});

test('deleting a note atomically removes saved text, every draft alias and history, retaining unrelated documents and cases',async()=>{
 const current=state(),other=state(),cases=await readVaultCases();
 current.previousVersions=[{...structuredClone(current),savedAt:new Date().toISOString()}];
 await saveNoteDocument(current,'SYNTHETIC DELETE');await saveNoteDocument(other,'SYNTHETIC KEEP');
 const aliases=[extensionDraftKey('initial','en'),extensionDraftKey('initial','en','',current.document.id),extensionDraftKey('followup','ru','',current.document.id)];
 for(const key of aliases)await writeVaultDraftVersioned(key,current,undefined,deletedNoteKey(current.document.id));
 const unrelated=extensionDraftKey('initial','en','',other.document.id);await writeVaultDraftVersioned(unrelated,other,undefined);
 await persistExtensionVersions(current.document.id,current.previousVersions);await persistExtensionVersions(other.document.id,[{...other,savedAt:new Date().toISOString()}]);
 const rows=await deleteNoteDocument(current.document.id);assert.equal(rows.some(item=>item.id===current.document.id),false);assert.ok(rows.some(item=>item.id===other.document.id));
 for(const key of aliases)assert.equal((await readVaultDraftVersioned(key)).value,undefined);
 assert.deepEqual((await readVaultDraftVersioned(unrelated)).value,other);assert.equal((await readExtensionVersions(current.document.id)).length,0);assert.equal((await readExtensionVersions(other.document.id)).length,1);
 assert.deepEqual((await readVaultDraftVersioned(deletedNoteKey(current.document.id))).value,{version:1,deleted:true});assert.deepEqual(await readVaultCases(),cases);
 await assert.rejects(assertNoteNotDeleted(current.document.id),/note_deleted/);
});

test('an unformatted draft can be deleted; a stale tab cannot restore its note, autosave or version history',async()=>{
 const current=state();current.document.sections[0].text='';const key=extensionDraftKey('scribe','en','',current.document.id);
 const revision=await writeVaultDraftVersioned(key,current,undefined,deletedNoteKey(current.document.id));
 await deleteNoteDocument(current.document.id);await deleteNoteDocument(current.document.id);
 await assert.rejects(writeVaultDraftVersioned(key,current,revision,deletedNoteKey(current.document.id)),/note_deleted/);
 await assert.rejects(writeVaultDraftVersioned(key,current,undefined,deletedNoteKey(current.document.id)),/note_deleted/);
 await assert.rejects(saveNoteDocument({...current,document:{...current.document,sections:[{id:'free-note',title:'SYNTHETIC',text:'late result'}]}},'SYNTHETIC STALE'),/note_deleted/);
 await assert.rejects(persistExtensionVersions(current.document.id,[{...current,savedAt:new Date().toISOString()}]),/note_deleted/);
 assert.equal((await readVaultDraftVersioned(key)).value,undefined);
});

test('concurrent save/delete and delayed autosave never resurrect a deleted note or lose another note',async()=>{
 const current=state(),other=state(),key=extensionDraftKey('initial','en','',current.document.id);
 await saveNoteDocument(current,'SYNTHETIC race');const revision=await writeVaultDraftVersioned(key,current,undefined,deletedNoteKey(current.document.id));
 const results=await Promise.allSettled([deleteNoteDocument(current.document.id),saveNoteDocument(current,'SYNTHETIC late save'),writeVaultDraftVersioned(key,current,revision,deletedNoteKey(current.document.id)),saveNoteDocument(other,'SYNTHETIC unrelated')]);
 const failures=JSON.stringify(results.map(result=>result.status==='rejected'?String(result.reason):result.status));assert.equal(results[0].status,'fulfilled',failures);assert.equal(results[3].status,'fulfilled',failures);
 assert.equal((await readSavedNotes()).some(item=>item.id===current.document.id),false);assert.ok((await readSavedNotes()).some(item=>item.id===other.document.id));assert.equal((await readVaultDraftVersioned(key)).value,undefined);
});

test('deletion is all-or-nothing when a batch is invalid or the encrypted vault is locked; encrypted notes delete after unlocking',async()=>{
 const current=state(),key=extensionDraftKey('initial','en','',current.document.id);await saveNoteDocument(current,'SYNTHETIC encrypted');await writeVaultDraftVersioned(key,current,undefined);
 await assert.rejects(rewriteVaultDrafts(['protocol-notes:'],()=>({put:[],remove:[key]})),/draft_scope/);assert.ok((await readSavedNotes()).some(item=>item.id===current.document.id));
 await createLocalVault('SYNTHETIC-test-password-only');lockVault();await assert.rejects(deleteNoteDocument(current.document.id));
 await openLocalVault('SYNTHETIC-test-password-only');assert.ok((await readSavedNotes()).some(item=>item.id===current.document.id));await deleteNoteDocument(current.document.id);
 assert.equal((await readVaultDraftVersioned(key)).value,undefined);assert.equal((await readSavedNotes()).some(item=>item.id===current.document.id),false);
});

test('delete controls and the irreversible-action explanation are localized in all ten languages',()=>{
 for(const locale of LIVE_LANGS)for(const key of ['deleteNote','deleteConfirm','deleted','deletedHint','emptyDocuments'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}
});
