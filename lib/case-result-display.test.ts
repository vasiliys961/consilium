import test from 'node:test';
import assert from 'node:assert/strict';
import type {Analysis,Event} from './casebook.ts';
import {analysisDisplayTitle,savedModuleHistory,savedModuleTitle} from './case-result-display.ts';
test('every saved result remains reachable with newest first and original source links intact',()=>{
 const events:Event[]=['a','b','c','d','e'].map(id=>({id:'instrument-ecg-'+id,at:id,kind:'note',text:id,moduleResult:{module:'ecg',sources:[{key:'sha-'+id,name:'source-'+id+'.csv'}]}}));events.push({id:'ordinary-question',at:'f',kind:'question',text:'Question'});const before=JSON.stringify(events);
 const {recent,earlier}=savedModuleHistory(events);assert.deepEqual(recent.map(e=>e.text),['e','d','c']);assert.deepEqual(earlier.map(e=>e.text),['b','a']);assert.equal(new Set([...recent,...earlier].map(e=>e.id)).size,5);assert.equal(earlier[1].moduleResult?.sources[0].key,'sha-a');assert.equal(JSON.stringify(events),before);
});
test('localized system headings do not replace physician-authored questions or stored module IDs',()=>{
 const generated={id:'instrument-ecg-synthetic',kind:'analysis',question:'ecg'} as Analysis;assert.equal(analysisDisplayTitle(generated),'ЭКГ');assert.equal(generated.question,'ecg');assert.equal(analysisDisplayTitle({...generated,question:'Custom physician question'}),'Custom physician question');assert.equal(analysisDisplayTitle({...generated,id:'physician-entry'}),'ecg');assert.equal(savedModuleTitle({id:'instrument-ecg-synthetic',moduleResult:{module:'ecg',sources:[]}}),'ЭКГ');
});
