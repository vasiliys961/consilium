import test from 'node:test';
import assert from 'node:assert/strict';
import {isTourRequest,parseTourState,tourHref,TOUR_PATHS} from './guided-tour.ts';
import {guidedTourCopy} from './guided-tour-copy.ts';

test('explicit tours stay local while clinical questions and refusals do not start tours',()=>{
 for(const text of ['проведи экскурсию по приложению','экскурсия','show me around','walk me through the app']) assert.equal(isTourRequest(text),true,text);
 for(const text of ['не хочу экскурсию','не надо экскурсию','do not start a tour','проведи разбор случая','Какие препараты назначить?']) assert.equal(isTourRequest(text),false,text);
});
test('tour restores only bounded steps and validated case identifiers',()=>{
 for(const value of [{version:1,step:-1},{version:1,step:9},{version:1,step:1.5},{version:2,step:0},{version:1,step:0,caseId:'https://example.com'}]) assert.equal(parseTourState(JSON.stringify(value)),null);
 assert.equal(parseTourState('broken'),null);
 const caseId='12345678-1234-1234-1234-123456789abc';
 assert.deepEqual(parseTourState(JSON.stringify({version:1,step:2,caseId})),{version:1,step:2,caseId});
 assert.equal(tourHref(2,caseId),'/consult?case='+caseId);
 assert.equal(tourHref(2,'https://example.com'),'/consult');
 assert.throws(()=>tourHref(9));
});
test('every supported language explains every fixed tour stop',()=>{
 for(const language of ['en','ru','es','fr','ar','hi','pt-BR','id','tr','zh-CN'] as const){const copy=guidedTourCopy(language);assert.equal(copy.text.length,TOUR_PATHS.length);assert.equal(copy.titles.length,TOUR_PATHS.length);assert.ok(copy.start&&copy.next&&copy.back&&copy.done);assert.ok(copy.text.every(Boolean));}
});
