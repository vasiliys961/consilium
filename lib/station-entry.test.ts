import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {stationProtocolHref} from './station-entry.ts';
import uiKeys from './station-ui-keys.json' with {type:'json'};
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
  for(const key of uiKeys){
   const text=workspaceText(code,key);assert.ok(text);
   if(code!=='ru')assert.notEqual(text,key,code+': '+key);
   if(code!=='ru'&&code!=='en'&&!['уд/мин','Видео','ЭКГ','Стандартный · Sonnet 5.5'].includes(key))assert.notEqual(text,workspaceText('en',key),code+': '+key);
  }
 }
});

test('Expanded ECG controls and help have no untranslated Russian UI in the English reference',()=>{
 const full=readFileSync(new URL('../app/components/analysis-workbench.tsx',import.meta.url),'utf8');
 const compact=full.slice(full.indexOf("  if(compact){\n    if(!draftLoaded)"),full.indexOf('  return (\n    <main className="case">'));
 const sources=[compact,readFileSync(new URL('../app/components/ecg-format-help.tsx',import.meta.url),'utf8')];
 const keys=new Set(sources.flatMap(s=>[...s.matchAll(/t\('([^']+)'\)/g),...s.matchAll(/buttonLabel="([^"]+)"/g)].map(m=>m[1])));
 for(const key of keys)assert.doesNotMatch(workspaceText('en',key),/[А-Яа-яЁё]/,key);
});
