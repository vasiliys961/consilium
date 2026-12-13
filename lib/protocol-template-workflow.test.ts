import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';import {EXTENSION_KINDS} from '../packages/protocol-extension/catalog.ts';
import {openReadyNoteInput,applyNoteInputTemplate} from '../packages/protocol-extension/ready-note-templates.ts';import {acceptNoteTemplate,noteCanFormat,noteStructureFromExample,selectNoteTemplate} from '../packages/protocol-extension/note-template-workflow.ts';
import {countryNoteTemplate,NOTE_COUNTRIES,NOTE_COUNTRY_SOURCES,noteCountryName,noteCountrySource,SOUTH_AMERICAN_NOTE_COUNTRIES,ARAB_NOTE_COUNTRIES} from '../packages/protocol-extension/country-note-templates.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
import {noteInputEvidence,noteSource} from '../packages/protocol-extension/note.ts';import {noteCopy} from '../packages/protocol-extension/note-copy.ts';import {noteClinicalSource} from '../packages/protocol-extension/note-clinical.ts';
import {redactText} from '../packages/intake/redact.ts';
import {readNoteTemplates,saveNoteTemplate} from './protocol-note-templates.ts';
const blank=():ExtensionState=>({version:1,kind:'initial',locale:'ru',notes:'',transcript:'',singleInput:true,document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:'ru',sections:[{id:'free-note',title:'SYNTHETIC',text:''}]}});
test('a suggested unedited template stays local and disabled until explicit acceptance; accepted retained findings become source, deletions never return',()=>{
 const offered=openReadyNoteInput(blank());assert.equal(noteCanFormat(offered),false);assert.equal(noteCanFormat({...offered,notes:offered.notes.replace('Жалобы:','Жалобы на приёме:')}),false);
 const accepted=acceptNoteTemplate(offered);assert.equal(noteCanFormat(accepted),true);assert.match(noteSource(accepted,accepted.template!),/Physician accepted this template/);assert.match(noteInputEvidence(accepted),/Температура нормальная/);
 const edited={...accepted,notes:accepted.notes.replace('Температура нормальная.','Температуру не измерял.')};const exact=noteSource(edited,edited.template!);assert.doesNotMatch(exact,/Температура нормальная/);assert.match(exact,/Температуру не измерял/);assert.equal(noteCanFormat({...accepted,notes:'Жалобы:\n___'}),false);assert.equal(offered.templateAccepted,undefined);
});
test('country is explicit and separate from language; built-ins cover all note types and UI languages without claiming to be full official forms',()=>{
 for(const locale of LIVE_LANGS)for(const country of NOTE_COUNTRIES)for(const kind of EXTENSION_KINDS){const text=countryNoteTemplate(kind,locale,country);assert.equal(Boolean(text.trim()),kind!=='scribe');assert.doesNotMatch(text,/^\(.+\)$/m);if(locale!=='ru')assert.doesNotMatch(text,/[а-яё]/i);}
 assert.notEqual(countryNoteTemplate('initial','en','GB'),countryNoteTemplate('initial','en','US'));assert.match(noteCountryName('US','ru'),/США|Соедин/);
 for(const country of ['RU','GB','US','ES'] as const){assert.match(NOTE_COUNTRY_SOURCES[country].url,/^https:/);const value=openReadyNoteInput({...blank(),noteCountry:country,template:countryNoteTemplate('initial','ru',country)});assert.equal(value.notes,value.template);const accepted=acceptNoteTemplate(value);assert.match(noteSource(accepted,accepted.template!),new RegExp(noteCountryName(country,'en'),'i'));assert.match(noteClinicalSource(accepted),new RegExp(noteCountryName(country,'en'),'i'));}
 assert.doesNotMatch(noteSource(openReadyNoteInput({...blank(),locale:'en'}),'Heading:\n'),/United States|United Kingdom/);
});
test('a completed sample contributes structure only; source fragments can be written out of order while the accepted heading order remains available',()=>{
 const sample='Жалобы: прежний пациент: кашель 20 дней.\nОсмотр:\nТемпература 40 °C, АД 90/50.\nДиагноз:\nПредыдущий диагноз пациента.\nЛечение: OLD DRUG 500 мг.';
 const structure=noteStructureFromExample(sample,'initial','ru');assert.match(structure,/Жалобы:\n___/);assert.doesNotMatch(structure,/20 дней|40 °C|90\/50|OLD DRUG|Предыдущий диагноз/);
 const current=acceptNoteTemplate(applyNoteInputTemplate(blank(),structure));current.notes='Лекарство пока не назначено.\nКашель вчера.\nТемпературу не измерял.';const source=noteSource(current,current.template!);assert.match(source,/Жалобы:\nОсмотр:\nДиагноз:\nЛечение:/);assert.match(source,/Температуру не измерял/);assert.doesNotMatch(source,/OLD DRUG|40 °C/);
});
test('only unchanged template guidance is omitted; parenthesized patient facts, negatives, doses and clinician orders stay',()=>{
 const template='Жалобы:\n(Опишите жалобы одним абзацем.)\n(Кашель появился вчера.)\nЛечение:\n(Не назначать НПВП.)\nАмоксициллин 500 мг 3 раза в день 5 дней.';
 const current=acceptNoteTemplate(applyNoteInputTemplate(blank(),template));const source=noteSource(current,current.template!);assert.doesNotMatch(source,/Опишите жалобы/);assert.match(source,/Кашель появился вчера/);assert.match(source,/Не назначать НПВП/);assert.match(source,/500 мг 3 раза в день 5 дней/);
});
test('personal templates retain independent country, language and organisation scopes',async()=>{
 const name='SYNTHETIC country '+crypto.randomUUID();for(const country of ['GB','US'] as const)await saveNoteTemplate({version:1,kind:'initial',locale:'en',country,name,text:'SYNTHETIC '+country});
 assert.equal((await readNoteTemplates('initial','en','', 'GB')).find(item=>item.name===name)?.text,'SYNTHETIC GB');assert.equal((await readNoteTemplates('initial','en','', 'US')).find(item=>item.name===name)?.text,'SYNTHETIC US');assert.equal((await readNoteTemplates('initial','ru','', 'GB')).some(item=>item.name===name),false);assert.equal((await readNoteTemplates('initial','en')).some(item=>item.name===name),false);
});
test('template choice and acceptance controls are localized in all interface languages',()=>{for(const locale of LIVE_LANGS)for(const key of ['country','internationalTemplate','countryBasis','countryAdapted','acceptTemplate','acceptTemplateHint','acceptedTemplate','exampleDocument','exampleDocumentHint'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}});

test('choosing a country or personal structure after writing preserves all source and the right document; only the formatting headings change',()=>{
 const current=acceptNoteTemplate(openReadyNoteInput(blank()));current.notes='SYNTHETIC врач сообщил: кашель вчера. Температуру не измерял.';current.document.sections[0].text='SYNTHETIC manual right edit.';
 const next=selectNoteTemplate(current,countryNoteTemplate('initial','ru','GB'));assert.equal(next.notes,current.notes);assert.equal(next.document.sections[0].text,current.document.sections[0].text);assert.equal(next.structureFromTemplate,true);assert.ok(next.previousVersions?.length);const source=noteSource(next,next.template!);assert.match(source,/SYNTHETIC врач сообщил/);assert.doesNotMatch(source,/Температура нормальная/);assert.match(source,/Оценка врача и предварительный диагноз:/);
});

test('public country metadata survives the existing privacy redactor without weakening patient-name removal',()=>{
 const current=acceptNoteTemplate({...openReadyNoteInput(blank()),noteCountry:'US'});const source=redactText(noteSource(current,current.template!)).text;assert.match(source,/united states/);assert.match(source,/Input acceptance:/);assert.match(redactText(noteClinicalSource(current)).text,/united states/);
});

test('requested regions are distinct country choices with explicit personal-template support; missing national forms never borrow Spain as their source',()=>{
 assert.equal(SOUTH_AMERICAN_NOTE_COUNTRIES.length,9);assert.equal(ARAB_NOTE_COUNTRIES.length,22);assert.ok(NOTE_COUNTRIES.includes('BR'));assert.ok(NOTE_COUNTRIES.includes('ID'));assert.equal(new Set(NOTE_COUNTRIES).size,NOTE_COUNTRIES.length);
 for(const country of [...SOUTH_AMERICAN_NOTE_COUNTRIES,...ARAB_NOTE_COUNTRIES]){assert.ok(noteCountryName(country,'en'));assert.equal(noteCountrySource(country),null);assert.match(countryNoteTemplate('initial','es',country),/Antecedentes|Historia|Exploración/);}
 assert.match(noteCountrySource('BR')!.url,/cfm/);assert.match(noteCountrySource('ID')!.url,/kemkes/);
 for(const locale of LIVE_LANGS)for(const key of ['focusCountries','southAmericaCountries','arabCountries','otherCountryPresets','customTemplateOffer','customCountryHint','loadCustomTemplate','loadDocumentExample'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}
});

test('personal-template instructions in the requested languages are omitted while clinical negatives remain',()=>{
 for(const [locale,hint,fact] of [['es','(Describa los síntomas en un párrafo.)','(No administrar el fármaco.)'],['pt-BR','(Descreva os sintomas.)','(Não iniciar o medicamento.)'],['id','(Jelaskan keluhan pasien.)','(Pasien tidak sesak.)'],['ar','(اذكر الأعراض الحالية.)','(لا توجد وذمة.)']] as const){const template='Clinical note:\n'+hint+'\n'+fact;const value=acceptNoteTemplate(applyNoteInputTemplate({...blank(),locale},template));const source=noteSource(value,value.template!);assert.ok(!source.includes(hint));assert.ok(source.includes(fact));}
});
