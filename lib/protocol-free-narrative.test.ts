import test from 'node:test';
import assert from 'node:assert/strict';
import {openReadyNoteInput,applyNoteInputTemplate} from '../packages/protocol-extension/ready-note-templates.ts';
import {acceptNoteTemplate} from '../packages/protocol-extension/note-template-workflow.ts';
import {noteSource,noteText} from '../packages/protocol-extension/note.ts';
import {initialNoteParts,INITIAL_NOTE_SOURCE} from '../packages/protocol-extension/initial-note-source.ts';
import {emptyInitialNoteFields} from '../packages/protocol-extension/note-text-format.ts';
import {noteFinalSource} from '../packages/protocol-extension/note-final.ts';
import {generateExtendedProtocol} from './protocol-extension.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
const blank=():ExtensionState=>({version:1,kind:'initial',locale:'ru',notes:'',transcript:'',singleInput:true,document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:'ru',sections:[{id:'free-note',title:'SYNTHETIC',text:''}]}});
// Reproduction of the reported failure; not a patient or a prescription.
const narrative='СИНТЕТИЧЕСКИЙ ПРИМЕР. кашель одышка насморк температура болеет 7 дней в настоящее время объективно хрипы в нижних отделах справа, притупление легочного звука рентгенологически инфильтрация там же диагноз пневмония, левофлоксацин 750 мг';
const initial=()=>acceptNoteTemplate(openReadyNoteInput(blank()));
test('free narrative can overwrite the first heading or appear under assessment without losing the selected complaints outline or source facts',()=>{
 for(const placement of ['first','assessment'] as const){const v=initial();v.notes=placement==='first'?v.notes.replace('Жалобы:',narrative):v.notes.replace('Оценка врача и предварительный диагноз:','Оценка врача и предварительный диагноз:\n'+narrative);
  const source=noteSource(v,v.template!),outline=source.split('Document template — heading structure only; current retained text below supplies the findings:\n')[1].split('\n\nCurrent source information:')[0];
  assert.ok(outline.startsWith('Жалобы:\nАнамнез заболевания:'));assert.match(outline,/Объективный осмотр:/);assert.match(outline,/Терапия и рекомендации:/);
  const parts=initialNoteParts(v.notes,v.template!),authored=parts.filter(p=>p.origin==='physician').map(p=>p.text).join('');assert.equal(authored,narrative);assert.ok(parts.some(p=>p.origin==='retained-template'&&p.text.includes('хрипов нет')));assert.ok(parts.some(p=>p.origin==='retained-template'&&p.text.includes('Температура нормальная')));
  assert.match(source,/PHYSICIAN ADDITIONS — priority/);assert.match(source,/nearHeading is cursor location, NOT clinical classification/);assert.ok(source.indexOf(narrative.slice(0,40))<source.indexOf('RETAINED TEMPLATE WORDING'));
 }
});
test('edits on a template line are distinguished from retained clauses, with exact numbers and negations; deleted originals never return',()=>{
 const v=initial();v.notes=v.notes.replace('Дыхание везикулярное, хрипов нет. Тоны сердца ритмичные.','Сухие хрипы справа. Тоны сердца ритмичные. SpO₂ 93%, температура 38.7 °C.').replace('Температура нормальная.','Температуру не измерял.');
 const parts=initialNoteParts(v.notes,v.template!);assert.equal(parts.find(p=>p.text.includes('Тоны сердца ритмичные'))?.origin,'retained-template');assert.equal(parts.find(p=>p.text.includes('Сухие хрипы справа'))?.origin,'physician');
 const source=noteSource(v,v.template!);assert.doesNotMatch(source,/Температура нормальная|хрипов нет/);assert.match(source,/38.7 °C/);assert.match(source,/93%/);assert.match(source,/Температуру не измерял/);
});
test('a personal initial outline survives free input, without restoring example facts or including local patient data',()=>{
 const v=acceptNoteTemplate(applyNoteInputTemplate(blank(),'Причина:\nOLD TEMPLATE SENTENCE.\nОсмотр:\nOLD EXAM.\nМой план:\n___'));v.notes=narrative;v.localPatient={name:'LOCAL_ONLY_NAME',identifier:'LOCAL_ONLY_ID'};const source=noteSource(v,v.template!);
 assert.match(source,/Причина:\nОсмотр:\nМой план:/);assert.doesNotMatch(source,/OLD TEMPLATE SENTENCE|OLD EXAM|LOCAL_ONLY/);assert.ok(source.includes(narrative));
});
test('initial cleanup removes empty units/dots without changing values, drug doses, schedules, decimal notation, negative findings or URLs',()=>{
 const broken='АД: мм рт. ст. Пульс: в минуту. ЧДД: в минуту. SpO₂: %.\nКонтроль: . Исследования к контролю: . Связь: .';
 const clean=emptyInitialNoteFields(broken);assert.doesNotMatch(clean,/мм рт|в минуту|%|: \./);for(const label of ['АД:','Пульс:','ЧДД:','SpO₂:','Контроль:','Связь:'])assert.ok(clean.includes(label));
 const actual='АД: 120/80 мм рт. ст. Пульс: 76 в минуту. ЧДД: 18 в минуту. SpO₂: 97 %.\nТерапия: 750 мг; 1 раз в сутки 5 дней. Температура: 38.7 °C. Хрипов нет.\nДоза: .5 mg. Ссылка: https://example.org/a.b';assert.equal(emptyInitialNoteFields(actual),actual);
});
test('the new initial-only contract is sent in the same single JSON call; final wording and every other note type retain the existing contract',async()=>{
 const v=initial();v.notes=v.notes.replace('Жалобы:',narrative);const source=noteSource(v,v.template!);let calls=0;
 for(const [kind,current,expected] of [['initial',source,true],['initial',noteFinalSource({...v,document:{...v.document,sections:[{id:'free-note',title:'SYNTHETIC',text:'Жалобы:\nСИНТЕТИЧЕСКИЙ правый текст.'}]}}),false],['referral',noteSource({...v,kind:'referral'},v.template!),false]] as const){
  const result=await generateExtendedProtocol({kind,locale:'ru',source:current,format:'note'},{env:{OPENROUTER_API_KEY:'SYNTHETIC'},fetch:async(_url,init)=>{calls++;const body=JSON.parse(String(init?.body));assert.deepEqual(body.response_format,{type:'json_object'});assert.equal(body.messages[0].content.includes('INITIAL PROTOCOL COMPOSITION:'),expected);if(expected){assert.ok(body.messages[1].content.includes(INITIAL_NOTE_SOURCE));assert.match(body.messages[0].content,/physical examination, never only in diagnosis/);assert.match(body.messages[0].content,/not automatically in current medicines too/);assert.match(body.messages[0].content,/by OMITTING the conflicting default, never by inventing its opposite/);assert.match(body.messages[0].content,/Missing measurement data does NOT mean the test\/measurement was not performed/);}return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({text:'АД: мм рт. ст.\nКонтроль: .'})}}]});}});
  assert.ok(result);if(expected)assert.equal(noteText(result.document),'АД:\n\nКонтроль:');else assert.match(noteText(result.document),/мм рт/);
 }
 assert.equal(calls,3);
});
