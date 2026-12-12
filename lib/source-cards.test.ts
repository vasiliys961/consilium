import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {validReference,referenceIdentity,type Reference} from './reference-types.ts';
import {chooseReference,referenceChoices,referenceBatch} from './reference-selection.ts';
import {newCase,persistCase,attachCaseReferences,type Analysis} from './casebook.ts';import {readVaultCaseById,readVaultDraftVersioned,writeVaultDraftVersioned,readVaultCases} from './local-vault.ts';
import {guidelineResultFromResponse} from './guideline-case-return.ts';
import {caseSourceCards,caseSourceWasCited} from './case-source-cards.ts';import {caseTurnPlan} from './case-turn.ts';import {conduct} from './conductor.ts';
import {retrievePassages,passageCitations} from './local-rag.ts';import {sourceCardCopy} from './source-card-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
const ref=(n:string,abstract=true):Reference=>validReference({title:'SYNTHETIC source '+n,url:'https://example.org/source-'+n,source:'europepmc',year:'2026',doi:'10.1234/SYNTHETIC-'+n,...(abstract?{abstract:'SYNTHETIC ABSTRACT '+n+' — not a full guideline or patient finding.'}:{}),fullTextUrl:'https://example.org/full-'+n})!;
const label=(kind:string)=>'SYNTHETIC '+kind;
test('selection snapshots deduplicate a publication identity, preserve exact chosen text and require actual abstract content',()=>{
 const a=ref('A'),b=ref('B');let items=chooseReference([],a,true);items=chooseReference(items,{...a,url:'https://doi.org/'+a.doi},true,'link');assert.equal(items.length,1);assert.equal(items[0].content,'link');
 items=chooseReference(items,b,true);const saved=structuredClone(items);b.abstract='SYNTHETIC changed search result';assert.deepEqual(items,saved);assert.equal(chooseReference(items,a,false).length,1);
 assert.throws(()=>referenceChoices([{reference:ref('empty',false),content:'abstract'}]));assert.throws(()=>referenceChoices([saved[0],saved[0]]));assert.throws(()=>referenceChoices(Array.from({length:33},(_,i)=>({reference:ref(String(i)),content:'link'}))));
 assert.equal(referenceIdentity(a),referenceIdentity({...a,doi:a.doi!.toLowerCase()}));
});
test('one atomic return attaches only explicitly chosen content, preserves metadata, and cannot leak an unchosen abstract through note metadata',async()=>{
 const value=newCase();value.context='SYNTHETIC existing case';await persistCase(value);const a=ref('A'),b=ref('B');
 const entries=await referenceBatch([{reference:a,content:'abstract'},{reference:b,content:'link'}],label);assert.ok(entries[0].file);assert.equal(entries[1].file,undefined);await attachCaseReferences(value.id,entries);await attachCaseReferences(value.id,entries);
 const saved=(await readVaultCaseById(value.id))!;assert.equal(saved.library?.length,1);assert.equal(saved.events.length,2);assert.equal(saved.context,value.context);assert.equal(saved.files.length,0);assert.equal(saved.library![0].text,a.abstract);assert.ok(saved.events.every(event=>event.reference?.year==='2026'));
 assert.doesNotMatch(JSON.stringify(saved),/SYNTHETIC ABSTRACT B/);assert.ok(saved.events.every(event=>!Object.hasOwn(event.reference??{},'abstract')));
 const cards=caseSourceCards(saved);assert.equal(cards.length,2);assert.equal(cards.find(card=>card.url===a.url)?.kind,'abstract');assert.equal(cards.find(card=>card.url===b.url)?.kind,'link');assert.equal(cards.find(card=>card.url===b.url)?.reference?.fullTextUrl,b.fullTextUrl);
});
test('a batch capacity failure or closed case never commits a prefix of the selected sources',async()=>{
 const value=newCase();value.library=Array.from({length:399},(_,i)=>({name:'SYNTHETIC existing '+i,sha256:i.toString(16).padStart(64,'0'),text:'SYNTHETIC existing'}));await persistCase(value);
 const entries=await referenceBatch([{reference:ref('capacity-A'),content:'abstract'},{reference:ref('capacity-B'),content:'abstract'}],label);await assert.rejects(attachCaseReferences(value.id,entries),/case_library_capacity/);let saved=(await readVaultCaseById(value.id))!;assert.equal(saved.events.length,0);assert.equal(saved.library!.length,399);
 await persistCase({...saved,status:'closed'});await assert.rejects(attachCaseReferences(value.id,entries),/case_not_active/);saved=(await readVaultCaseById(value.id))!;assert.equal(saved.events.length,0);assert.equal(saved.library!.length,399);
});
test('repeat transfer preserves explicit exclusion, and a later abstract upgrade retains the earlier link record without duplicate content',async()=>{
 const value=newCase();await persistCase(value);const a=ref('upgrade');const link=await referenceBatch([{reference:{...a,source:'pubmed'},content:'link'}],label);await attachCaseReferences(value.id,link);
 const content=await referenceBatch([{reference:a,content:'abstract'}],label);await attachCaseReferences(value.id,content);let saved=(await readVaultCaseById(value.id))!;assert.equal(saved.events.length,2);assert.equal(saved.library!.length,1);
 saved.library![0].includeInAnalysis=false;await persistCase(saved);await attachCaseReferences(value.id,content);saved=(await readVaultCaseById(value.id))!;assert.equal(saved.library![0].includeInAnalysis,false);assert.equal(saved.events.length,2);assert.equal(caseSourceCards(saved).length,1);assert.equal(caseSourceCards(saved)[0].reference?.source,'europepmc');
});
test('case cards distinguish attached book excerpts and AI summaries from link-only metadata, without inventing a document year',()=>{
 const value=newCase();value.library=[{name:'SYNTHETIC book excerpt',sha256:'a'.repeat(64),text:'SYNTHETIC excerpt',librarySource:{title:'SYNTHETIC book',documentId:'book A',chunkId:'page2',page:2}},{name:'SYNTHETIC AI summary',sha256:'b'.repeat(64),text:'SYNTHETIC AI DRAFT'}];
 const cards=caseSourceCards(value);assert.equal(cards[0].kind,'excerpt');assert.match(cards[0].url!,/^\/library\?book=book\+A&page=2&case=/);assert.equal(cards[0].locator,'PDF 2');assert.equal(cards[0].year,undefined);assert.equal(cards[1].kind,'document');
 const result=guidelineResultFromResponse({text:'SYNTHETIC AI SUMMARY',model:'SYNTHETIC/no-model',estimatedUsd:0,inputTokens:0,outputTokens:0,searchMode:'standard'},{topic:'SYNTHETIC source summary',specialty:'',language:'en',caseId:value.id});value.guidelineReports=[{id:'b'.repeat(64),savedAt:value.created,referenceSha256:'b'.repeat(64),referenceName:'SYNTHETIC',result}];assert.equal(caseSourceCards(value)[1].kind,'summary');
 value.events=[{id:'legacy',kind:'note',at:value.created,text:'SYNTHETIC https://example.org/legacy'}];assert.equal(caseSourceCards(value).at(-1)?.kind,'link');
});
test('a source badge requires a current exact version and an explicit unheld reference to actual attached passage text',async()=>{
 const value=newCase(),entry=(await referenceBatch([{reference:ref('cited'),content:'abstract'}],label))[0];value.library=[entry.file!];const versions=(await caseTurnPlan(value)).versions,result=conduct({text:'SYNTHETIC'});result.citations=passageCitations(retrievePassages('SYNTHETIC',value.library),'2026-12-12');
 const analysis:Analysis={id:'SYNTHETIC mock response',at:value.created,context:'SYNTHETIC',materialVersions:versions,result};value.analyses=[analysis];assert.equal(caseSourceWasCited(value,value.library[0],versions),false);
 const citation=result.citations[0];result.draft.statements=[{text:'SYNTHETIC mocked claim',source:citation.passageId!,held:false,memory:false,action:'information'}];assert.equal(caseSourceWasCited(value,value.library[0],versions),true);
 result.draft.statements[0].held=true;assert.equal(caseSourceWasCited(value,value.library[0],versions),false);result.draft.statements[0].held=false;
 result.citations[0]={...citation,abstract:undefined,excerpt:undefined};assert.equal(caseSourceWasCited(value,value.library[0],versions),false);result.citations[0]=citation;
 value.library[0]={...value.library[0],sha256:'f'.repeat(64)};assert.equal(caseSourceWasCited(value,value.library[0],(await caseTurnPlan(value)).versions),false);
});
test('saved selection is local, versioned and survives reload without automatically adding files or creating a case',async()=>{
 const before=(await readVaultCases()).length;const items=referenceChoices([{reference:ref('persist'),content:'abstract'}]),key='reference-selection:v1:'+JSON.stringify(['SYNTHETIC case']);await writeVaultDraftVersioned(key,{version:1,items},undefined);const restored=(await readVaultDraftVersioned<{version:number;items:unknown}>(key)).value!;assert.deepEqual(referenceChoices(restored.items),items);assert.equal(restored.version,1);
 assert.equal((await readVaultCases()).length,before);
});
test('source card copy is deterministic in all ten UI languages',()=>{for(const locale of LIVE_LANGS)for(const key of ['select','selected','transfer','clear','abstractAvailable','fullTextAvailable','selectedForAnalysis','cited','document','summary','hint','error','limit','content','yearUnknown'] as const){assert.ok(sourceCardCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(sourceCardCopy(locale,key),/[а-яё]/i);}});
