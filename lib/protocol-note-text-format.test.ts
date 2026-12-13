import test from 'node:test';import assert from 'node:assert/strict';
import {plainNoteText} from '../packages/protocol-extension/note-text-format.ts';
import {cleanNoteFormatting,restoreExtensionVersion} from '../packages/protocol-extension/versions.ts';
import {insertClinicalNoteReply,noteClinicalSource} from '../packages/protocol-extension/note-clinical.ts';
import {noteText,noteSource} from '../packages/protocol-extension/note.ts';
import {noteExportText} from '../packages/protocol-extension/note-patient.ts';
import {createProtocolDocx} from '../packages/protocol/docx.ts';import {catalogZip} from '../packages/intake/zip.ts';
import {generateExtendedProtocol} from './protocol-extension.ts';import {noteCopy} from '../packages/protocol-extension/note-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
const state=():ExtensionState=>({version:1,kind:'initial',locale:'ru',singleInput:true,notes:'SYNTHETIC physician findings; no new prescription.',transcript:'',template:'Оценка:\nПлан:',noteBaseline:'SYNTHETIC baseline',generatedFrom:'SYNTHETIC source',document:{id:crypto.randomUUID(),kind:'encounter',created:new Date().toISOString(),locale:'ru',sections:[{id:'free-note',title:'SYNTHETIC',text:'SYNTHETIC manual physician document.'}]}});
test('plain note presentation keeps clinical signs, numbers, footnotes, identifiers, list order and complete citation URLs',()=>{
 const url='https://example.org/guide/_dose_?section=a(b)&unit=mg#table-2';
 const input='### SYNTHETIC предложения\n- **Препарат Q:** не назначен; 5 мг 2 раза в день, 3 дня. [1]\n* __Проверить:__ SpO₂ < 90%, АД 120/80; > 90 не равно 90.\n1. HLA_A*02:01; NM_000001_c.2; 2 * 3 = 6; 2**3**4; 3*10^9/л; сноска*.\n[Источник]('+url+')\n'+url;
 const output=plainNoteText(input);assert.doesNotMatch(output,/^###|\*\*Препарат|__Проверить__/m);assert.match(output,/• Проверить/);
 for(const item of ['Препарат Q: не назначен; 5 мг 2 раза в день, 3 дня. [1]','SpO₂ < 90%','АД 120/80','> 90 не равно 90','1. HLA_A*02:01','NM_000001_c.2','2 * 3 = 6','2**3**4','3*10^9/л','сноска*',url])assert.ok(output.includes(item),item);
 assert.equal(output.split(url).length,3);assert.equal(plainNoteText(output),output);assert.equal(plainNoteText('~~Отменённое предложение~~'), '~~Отменённое предложение~~');assert.equal(plainNoteText('**норма**'), 'норма');assert.equal(plainNoteText('* 10^9/л'), '* 10^9/л');const malformed=' **a'.repeat(3000);assert.equal(plainNoteText(malformed),malformed);
});
test('formatted clinical reply is inserted as plain text without rewriting physician text or losing raw provenance/idempotence',()=>{
 const current=state(),before=noteText(current.document),source=noteClinicalSource(current);current.generatedFrom=noteSource(current,current.template!);
 const reply={text:'### SYNTHETIC варианты\n- **Уточнить:** данных недостаточно. [1]\n[Документ](https://example.org/source_(2026))',model:'SYNTHETIC Sonnet response',cost:0,usageComplete:false,searched:false,sources:[]};
 const next=insertClinicalNoteReply(current,reply,source),text=noteText(next.document);assert.ok(text.startsWith(before));assert.match(text,/ПРЕДЛОЖЕНИЯ МОДЕЛИ/);assert.match(text,/Уточнить: данных недостаточно/);assert.match(text,/https:\/\/example.org\/source_\(2026\)/);assert.doesNotMatch(text,/###|\*\*Уточнить/);assert.equal(next.noteClinical?.reply.text,reply.text);assert.equal(insertClinicalNoteReply(next,reply,source),next);assert.equal(noteText(next.previousVersions![0].document),before);
});
test('existing document markup can be removed locally with a restorable version and plain DOCX export; separate patient fields are retained',async()=>{
 const current=state();current.localPatient={name:'SYNTHETIC_LOCAL_NAME',identifier:'SYNTHETIC_LOCAL_ID'};const raw='### SYNTHETIC раздел\n**Текст:** доза 5 мг не подтверждена; значение < 90. [1]\nhttps://example.org/_unchanged_';current.document.sections[0].text=raw;
 const cleaned=cleanNoteFormatting(current);assert.equal(noteText(current.document),raw);assert.equal(cleaned.notes,current.notes);assert.equal(cleaned.noteBaseline,current.noteBaseline);assert.equal(cleaned.generatedFrom,current.generatedFrom);assert.equal(noteText(restoreExtensionVersion(cleaned,0).document),raw);assert.equal(cleanNoteFormatting(cleaned),cleaned);
 const exported=noteExportText(current,raw);assert.match(exported,/SYNTHETIC_LOCAL_NAME/);assert.match(exported,/SYNTHETIC_LOCAL_ID/);assert.doesNotMatch(exported,/###|\*\*Текст/);assert.match(exported,/5 мг не подтверждена/);assert.match(exported,/https:\/\/example.org\/_unchanged_/);
 const bytes=createProtocolDocx({title:'SYNTHETIC',text:exported,locale:'ru'}),part=catalogZip(bytes,'full').find(item=>item.name==='word/document.xml');assert.ok(part);const xml=new TextDecoder().decode((await part.open())!);assert.doesNotMatch(xml,/###|\*\*Текст/);assert.match(xml,/&lt; 90/);
 for(const locale of LIVE_LANGS)for(const key of ['cleanFormatting','formattingCleaned'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}
});
test('formatter normalizes Markdown inside its JSON document in one provider call without losing supplied facts',async()=>{
 let calls=0;const result=await generateExtendedProtocol({kind:'initial',locale:'ru',source:'SYNTHETIC supplied facts only.',format:'note'},{env:{OPENROUTER_API_KEY:'SYNTHETIC'},fetch:async(_url,init)=>{calls++;const body=JSON.parse(String(init?.body));assert.match(body.messages[0].content,/no Markdown hashes/);return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({text:'### SYNTHETIC раздел\n**Осмотр:** температуру не измерял.'})}}],usage:{prompt_tokens:10,completion_tokens:20}});}});
 assert.equal(calls,1);assert.equal(result?.document.sections[0].text,'SYNTHETIC раздел\nОсмотр: температуру не измерял.');
});
