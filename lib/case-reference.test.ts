import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {newCase,persistCase,attachCaseReference,attachCaseLibraryPages} from './casebook.ts';
import {readVaultCaseById} from './local-vault.ts';
import {newCaseReferences,referenceCaseFile,pinLibraryFiles} from './case-reference.ts';
import {validReference,referenceEventId} from './reference-types.ts';
import {preparePrivacy} from './privacy-prepare.ts';
import {transferFile} from './privacy-types.ts';
import {retrievePassages,passageCitations} from './local-rag.ts';
import {validCaseInput} from './input-validation.ts';
import {pendingCaseMaterials} from './case-followup.ts';
import {conduct} from './conductor.ts';
import {caseAnalysisInput} from './casebook.ts';
import {caseDialogueRows} from './case-dialogue-i18n.ts';
import {WORKSPACE_LANGUAGES,workspaceText} from './workspace-i18n.ts';
test('selected abstract retains URL and year through review and citation; link-only records never become read text',async()=>{
 const ref=validReference({title:'SYNTHETIC guideline',url:'https://example.org/guideline',source:'europepmc',year:'2026',abstract:'Synthetic pleural guideline abstract; this is NOT full text.'})!;
 const file=await referenceCaseFile(ref);assert.ok(file);assert.equal(await referenceCaseFile({...ref,abstract:undefined}),undefined);
 const prepared=await preparePrivacy({referenceFiles:[file]});const approved=await preparePrivacy({referenceFiles:prepared.body.referenceFiles?.map(transferFile)},{finalize:true});assert.equal(validCaseInput(approved.body),true);
 const passages=retrievePassages('Any physician question',approved.body.referenceFiles!);const citation=passageCitations(passages,'2026-12-11')[0];assert.equal(citation.url,ref.url);assert.equal(citation.year,'2026');assert.equal(citation.abstract,ref.abstract);assert.equal(citation.excerpt,undefined);
 assert.equal(validCaseInput({referenceFiles:[{...file,referenceSource:{...file.referenceSource,url:'https://localhost/x'}}]}),false);
 const c=newCase();await persistCase(c);const id=await referenceEventId(ref);await attachCaseReference(c.id,id,'SYNTHETIC source record',file);await attachCaseReference(c.id,id,'SYNTHETIC source record',file);
 const saved=await readVaultCaseById(c.id);assert.equal(saved?.events.length,1);assert.equal(saved?.library?.length,1);assert.equal(saved?.library?.[0].referenceSource?.url,ref.url);
 await persistCase({...saved!,status:'closed'});await assert.rejects(()=>attachCaseReference(c.id,id,'late',file),/case_not_active/);
});
test('fragments from multiple books append without duplicates and remain pending until a successful response uses them',async()=>{
 const c=newCase();await persistCase(c);
 const files=await pinLibraryFiles(['A','B'].map((title,index)=>({name:'excerpt.txt',text:'SYNTHETIC source excerpt '+title,librarySource:{title,documentId:title,chunkId:'p1',page:index+1}})));
 await attachCaseLibraryPages(c.id,files);await attachCaseLibraryPages(c.id,files);const saved=(await readVaultCaseById(c.id))!;assert.equal(saved.library?.length,2);assert.equal(pendingCaseMaterials(saved).length,2);
 const input=caseAnalysisInput(saved);saved.analyses=[{id:'done',at:saved.updated,context:input.text,materialsKey:input.materialsKey,result:{...conduct({text:'SYNTHETIC'}),clinicalDraft:'generated'}}];assert.equal(pendingCaseMaterials(saved).length,0);
 saved.library![0]={...saved.library![0],sha256:'changed'};assert.equal(pendingCaseMaterials(saved).length,1);
});
test('new physician dialogue controls have complete static translations in every supported UI language',()=>{for(const row of caseDialogueRows){assert.equal(row.length,10);for(const language of WORKSPACE_LANGUAGES){const text=workspaceText(language.code,row[0]);assert.ok(text);if(language.code!=='ru')assert.doesNotMatch(text,/[А-Яа-яЁё]/u);}}});

test('automatic library retrieval does not resend a pinned or explicitly disabled excerpt',()=>{
 const pinned={name:'pinned.txt',text:'SYNTHETIC',includeInAnalysis:false,librarySource:{title:'Book A',documentId:'a',chunkId:'1',page:1}};
 const repeated={...pinned,name:'library-excerpt.txt',includeInAnalysis:true};const other={...repeated,librarySource:{...pinned.librarySource,documentId:'b',title:'Book B'}};
 assert.deepEqual(newCaseReferences([pinned],[repeated,other,other]),[other]);
});
