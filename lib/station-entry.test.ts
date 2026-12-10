import test from 'node:test';
import assert from 'node:assert/strict';
import {stationProtocolHref} from './station-entry.ts';
import {WORKSPACE_LANGUAGES,workspaceText} from './workspace-i18n.ts';
test('Every interface locale opens RU or Global directly, preserving language and case',()=>{
 for(const {code} of WORKSPACE_LANGUAGES){
  const url=new URL(stationProtocolHref(code,'synthetic-01'),'http://127.0.0.1:3207');
  assert.equal(url.pathname,'/protocol');assert.equal(url.searchParams.get('edition'),code==='ru'?'ru':'en');
  assert.equal(url.searchParams.get('locale'),code);assert.equal(url.searchParams.get('case'),'synthetic-01');
 }
 assert.equal(new URL(stationProtocolHref('en'),'http://local').searchParams.has('case'),false);
});

test('New station controls and file status are localized instead of leaking English or Russian in other interfaces',()=>{
 for(const {code} of WORKSPACE_LANGUAGES){
  for(const key of ['Добавить файл','Материалы и источники','Будет использован в разборе','Вопрос из консультации','Текст извлечён локально']){
   const text=workspaceText(code,key);assert.ok(text);
   if(code!=='ru')assert.notEqual(text,key,code+': '+key);
   if(code!=='ru'&&code!=='en')assert.notEqual(text,workspaceText('en',key),code+': '+key);
  }
 }
});
