import test from 'node:test';
import assert from 'node:assert/strict';
import {stationProtocolHref} from './station-entry.ts';
import {WORKSPACE_LANGUAGES} from './workspace-i18n.ts';
test('Every interface locale opens RU or Global directly, preserving language and case',()=>{
 for(const {code} of WORKSPACE_LANGUAGES){
  const url=new URL(stationProtocolHref(code,'synthetic-01'),'http://127.0.0.1:3207');
  assert.equal(url.pathname,'/protocol');assert.equal(url.searchParams.get('edition'),code==='ru'?'ru':'en');
  assert.equal(url.searchParams.get('locale'),code);assert.equal(url.searchParams.get('case'),'synthetic-01');
 }
 assert.equal(new URL(stationProtocolHref('en'),'http://local').searchParams.has('case'),false);
});
