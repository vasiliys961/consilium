import test from 'node:test';
import assert from 'node:assert/strict';
import {conduct} from './conductor.ts';
import {newCase} from './casebook.ts';
import {caseLibraryQuery,caseSourceTopic,startCaseSourceLookup} from './case-source-context.ts';
test('generic treatment questions retain clinical topic for retrieval without publishing the clinical record',()=>{
 const value=newCase();value.context='SYNTHETIC PATIENT: кашель, гнойная мокрота, лихорадка 39 °C; код case-123.';value.question='Какие варианты лечения подходят?';
 assert.match(caseLibraryQuery(value),/мокрота/);assert.equal(caseSourceTopic(value),'cough fever sputum');assert.doesNotMatch(caseSourceTopic(value),/39|PATIENT|case-123/);
 value.events.push({id:'new',at:value.created,kind:'note',text:'Возможен плевральный выпот; это гипотеза.'});assert.match(caseSourceTopic(value),/pleural effusion/);
});

test('unknown disease and synthetic identifiers cause zero external searches even on explicit contextual entry',()=>{
 const value=newCase();value.context='SYNTHETIC rare Zorblan syndrome; physician fictional Elara Voss, 12 Lantern Avenue';value.question='Что проверить перед лечением Zorblan syndrome?';
 let calls=0,topic='';assert.equal(startCaseSourceLookup(value,'',{explicit:true,guidelines:true},query=>{topic=query;},()=>{calls++;}),false);assert.equal(calls,0);assert.equal(topic,'');assert.match(caseLibraryQuery(value),/Lantern Avenue/); // local context remains local
 value.context='SYNTHETIC pneumonia';startCaseSourceLookup(value,'',{explicit:false,guidelines:true},()=>{},()=>{calls++;});assert.equal(calls,0);
 startCaseSourceLookup(value,'',{explicit:true,guidelines:true},query=>{topic=query;},query=>{calls++;assert.equal(query,'pneumonia AND (guideline OR consensus OR recommendation)');});assert.equal(calls,1);assert.doesNotMatch(topic,/Voss|Lantern|Zorblan/);
});

test('a short completed answer supplies a search hypothesis even without a structured clinical report',()=>{
 const value=newCase();value.question='Что проверить дальше?';value.context='SYNTHETIC isolated observations';value.analyses=[{id:'short',at:value.created,context:'SYNTHETIC',result:{...conduct({text:'SYNTHETIC'}),clinicalDraft:'generated',draft:{status:'unsigned',summary:'SYNTHETIC provisional pneumonia hypothesis, not a new patient fact.',statements:[]}}}];
 assert.equal(caseSourceTopic(value),'pneumonia');assert.match(caseLibraryQuery(value),/provisional pneumonia/);assert.equal(value.context,'SYNTHETIC isolated observations');
});
