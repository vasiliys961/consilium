import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {noteFinalSource} from '../packages/protocol-extension/note-final.ts';
import {prepareFinalNoteResult,prepareNoteResult,applyNoteProposal} from '../packages/protocol-extension/note-update.ts';
import {noteSource,noteText,editNote} from '../packages/protocol-extension/note.ts';
import {noteExportText} from '../packages/protocol-extension/note-patient.ts';import {createProtocolDocx} from '../packages/protocol/docx.ts';import {catalogZip} from '../packages/intake/zip.ts';
import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';import {restoreExtensionVersion} from '../packages/protocol-extension/versions.ts';import {noteCopy} from '../packages/protocol-extension/note-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
function state():ExtensionState{return {version:1,kind:'initial',locale:'en',noteCountry:'BR',singleInput:true,notes:'SYNTHETIC LEFT ONLY. Deleted old finding.',transcript:'SYNTHETIC OLD TRANSCRIPT',template:'Reason:\nExamination:',noteBaseline:'Original model wording.',generatedFrom:'original-left-source',localPatient:{name:'SYNTHETIC_LOCAL_NAME',birthDate:'1980-01-02',identifier:'SYNTHETIC_LOCAL_ID'},document:{id:crypto.randomUUID(),kind:'encounter',created:new Date().toISOString(),locale:'en',sections:[{id:'free-note',title:'SYNTHETIC',text:'Reason:\nSYNTHETIC manually corrected right wording.\nExamination:\nTemperature not measured. New BP 120/80.\nAI PROPOSALS — FOR PHYSICIAN REVIEW\nSYNTHETIC provisional proposal.'}]}};}
const result=(value:ExtensionState,text:string)=>({document:editNote(value.document,text,'SYNTHETIC'),usage:{model:'SYNTHETIC NO MODEL',estimatedUsd:0,durationMs:0}});
test('final wording takes only the current right document, excludes old left/transcript and local patient fields, and preserves proposal labels',()=>{
 const value=state(),source=noteFinalSource(value);assert.match(source,/FINAL EDITORIAL REVISION/);assert.match(source,/country=BR/);assert.match(source,/New BP 120\/80/);assert.match(source,/AI PROPOSALS — FOR PHYSICIAN REVIEW/);assert.doesNotMatch(source,/LEFT ONLY|OLD TRANSCRIPT|Deleted old finding|LOCAL_NAME|1980-01-02|LOCAL_ID/);
 assert.throws(()=>noteFinalSource({...value,document:editNote(value.document,'','SYNTHETIC')}),/final_note_empty/);
});
test('final wording is reviewable and cancellable; apply archives the manually edited document without changing left evidence or its merge baseline',async()=>{
 const value=state(),text=noteText(value.document).replace('manually corrected right wording','polished right wording');const review=prepareFinalNoteResult(value,result(value,text),noteFinalSource(value));assert.equal(review.noteProposal?.operation,'finalize');assert.equal(noteText(review.document),noteText(value.document));assert.equal(review.notes,value.notes);
 const cancelled={...review,noteProposal:undefined};assert.equal(noteText(cancelled.document),noteText(value.document));assert.equal(cancelled.noteBaseline,value.noteBaseline);assert.equal(cancelled.generatedFrom,value.generatedFrom);
 const applied=applyNoteProposal(review);assert.equal(noteText(applied.document),text);assert.equal(applied.notes,value.notes);assert.equal(applied.noteBaseline,value.noteBaseline);assert.equal(applied.generatedFrom,value.generatedFrom);assert.equal(applied.previousVersions?.length,1);assert.equal(noteText(restoreExtensionVersion(applied,0).document),noteText(value.document));
 const key='SYNTHETIC-final-'+crypto.randomUUID();await writeVaultDraftVersioned(key,applied,undefined);assert.deepEqual((await readVaultDraftVersioned<ExtensionState>(key)).value,applied);
 assert.throws(()=>applyNoteProposal({...review,document:editNote(value.document,'later right edit','SYNTHETIC')}),/proposal_changed/);
 // A later left-only regeneration cannot silently discard the extra right-side facts.
 const later={...applied,notes:applied.notes+' New left information.'};const laterReview=prepareNoteResult(later,result(later,'Different left-only model response.'),noteSource(later,later.template!));assert.ok(laterReview.noteProposal?.pieces.some(piece=>!('text' in piece)&&piece.conflict));
});
test('local identifiers are present in TXT/share/print text and generated DOCX, while remaining absent from final model source',async()=>{
 const value=state(),exported=noteExportText(value,noteText(value.document));assert.match(exported,/SYNTHETIC_LOCAL_NAME/);assert.match(exported,/1980-01-02/);assert.match(exported,/SYNTHETIC_LOCAL_ID/);
 const bytes=createProtocolDocx({title:'SYNTHETIC',text:exported,locale:'en'}),document=catalogZip(bytes,'full').find(item=>item.name==='word/document.xml');assert.ok(document);const xml=new TextDecoder().decode((await document.open())!);for(const marker of ['SYNTHETIC_LOCAL_NAME','1980-01-02','SYNTHETIC_LOCAL_ID'])assert.ok(xml.includes(marker));
 for(const locale of LIVE_LANGS)for(const key of ['workspaceSettings','formatFinal','finalHint','reviewFinal','applyFinal','finalUpdated','localExportHint'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}
});
