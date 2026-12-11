import test from 'node:test';
import assert from 'node:assert/strict';
import {newCase} from './casebook.ts';
import {caseLibraryQuery,caseSourceTopic} from './case-source-context.ts';
test('generic treatment questions retain clinical topic for retrieval without publishing the clinical record',()=>{
 const value=newCase();value.context='SYNTHETIC PATIENT: кашель, гнойная мокрота, лихорадка 39 °C; код case-123.';value.question='Какие варианты лечения подходят?';
 assert.match(caseLibraryQuery(value),/мокрота/);assert.equal(caseSourceTopic(value),'cough fever sputum');assert.doesNotMatch(caseSourceTopic(value),/39|PATIENT|case-123/);
 value.events.push({id:'new',at:value.created,kind:'note',text:'Возможен плевральный выпот; это гипотеза.'});assert.match(caseSourceTopic(value),/pleural effusion/);
});
