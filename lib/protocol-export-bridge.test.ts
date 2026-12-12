import test from 'node:test';
import assert from 'node:assert/strict';
import {protocolExportMessage} from './protocol-bridge.ts';
import {createProtocolDocx} from '../packages/protocol/docx.ts';
import {catalogZip} from '../packages/intake/zip.ts';
const session='12345678-1234-1234-1234-123456789abc';
const message={type:'concilium.protocol.export',session,format:'docx',locale:'ru',text:'Исходный текст\nSYNTHETIC EDIT <не подписан> & проверить'};
test('embedded export preserves the current edited text through the real HTTP DOCX builder',async()=>{
 const request=protocolExportMessage(message,session,'ru');assert.ok(request);
 const bytes=createProtocolDocx({title:'Протокол осмотра',text:request.text,locale:'ru'});
 const entries=catalogZip(bytes,'full');const document=new TextDecoder().decode((await entries.find(entry=>entry.name==='word/document.xml')!.open())!);
 assert.match(document,/SYNTHETIC EDIT &lt;не подписан&gt; &amp; проверить/);assert.match(document,/Исходный текст/);
 assert.equal(protocolExportMessage({...message,format:'print'},session,'ru')?.text,message.text);
});
test('foreign sessions, languages and unsupported export payloads never authorize a file or print',()=>{
 for(const value of [{...message,session:'87654321-1234-1234-1234-123456789abc'},{...message,locale:'en'},{...message,format:'html'},{...message,text:''},{...message,text:'A'.repeat(100001)},{...message,text:'Ошибка: synthetic provider failure'},{...message,type:'other'},null])assert.equal(protocolExportMessage(value,session,'ru'),null);
 assert.equal(protocolExportMessage(message,'bad-session','ru'),null);
});

test('all supported export locales preserve Unicode, language and Arabic direction without silently relabeling another language',async()=>{
 const {LOCALES}=await import('./locale.ts');const {nativeProtocolExportCopy}=await import('./native-protocol-export-copy.ts');
 for(const {code} of LOCALES){
  const text=`EXPORT_QA_${code} · العربية · हिन्दी · 中文 · русский · <not signed> & 12.5 mg`;
  const request=protocolExportMessage({...message,locale:code,text},session,code);assert.ok(request,code);
  assert.equal(protocolExportMessage({...message,locale:code,text},session,code==='en'?'ru':'en'),null);
  const copy=nativeProtocolExportCopy(code);assert.ok(copy.title&&copy.print&&copy.back);
  const entries=catalogZip(createProtocolDocx({title:copy.title,text,locale:code}),'full');
  const xml=new TextDecoder().decode((await entries.find(entry=>entry.name==='word/document.xml')!.open())!);
  assert.match(xml,new RegExp(`EXPORT_QA_${code}`));assert.ok(xml.includes(`w:val="${code}"`));
  assert.ok(xml.includes('العربية')&&xml.includes('हिन्दी')&&xml.includes('中文'));assert.ok(xml.includes('&lt;not signed&gt; &amp;'));
  assert.equal(xml.includes('<w:bidi/>'),code==='ar');
 }
});
