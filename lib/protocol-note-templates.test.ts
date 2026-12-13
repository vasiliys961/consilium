import test from 'node:test';
import assert from 'node:assert/strict';
import {detailedNoteTemplate,upgradeEmptyNoteTemplate,hasNoteEvidence,noteEvidence} from '../packages/protocol-extension/note-templates.ts';
import {EXTENSION_KINDS,EXTENSION_TEMPLATES,type ExtensionState} from '../packages/protocol-extension/catalog.ts';
import {extensionHeading} from '../packages/protocol-extension/headings.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
import {noteSource} from '../packages/protocol-extension/note.ts';
import {extensionCopy} from '../packages/protocol-extension/copy.ts';
const blank=():ExtensionState=>({version:1,kind:'initial',locale:'ru',notes:'',transcript:'',template:EXTENSION_TEMPLATES.initial.map(id=>extensionHeading('ru',id)+':\n').join('\n'),document:{id:crypto.randomUUID(),created:'2026-12-12T12:00:00Z',kind:'encounter',locale:'ru',sections:[{id:'free-note',title:'SYNTHETIC',text:'',sourceIds:[]}]}});
test('document templates contain usable section instructions in every supported language, without copied patient examples or insurer defaults',()=>{
 for(const lang of LIVE_LANGS){const values=EXTENSION_KINDS.map(kind=>detailedNoteTemplate(kind,lang));assert.equal(new Set(values).size,14);for(const value of values){assert.ok((value.match(/\n\(/g)??[]).length>=4);assert.doesNotMatch(value,/Maya Chen|NPI|CPT|HCPCS|HIPAA|600 mg IV|ceftriaxone 2 g|cephalexin 500|Ocrevus/);if(lang!=='ru')assert.doesNotMatch(value,/[а-яё]/i);}}
 const initial=detailedNoteTemplate('initial','ru');for(const label of ['Жалобы:','Анамнез заболевания:','Анамнез жизни:','Объективный осмотр:','Назначенные обследования:','Терапия и рекомендации:'])assert.ok(initial.includes(label));assert.match(initial,/АД, пульс, ЧДД, SpO₂/);assert.match(initial,/одним связным абзацем/);assert.match(detailedNoteTemplate('reconciliation','ru'),/прежнюю схему → новую/);assert.match(detailedNoteTemplate('discharge','en'),/principal diagnosis/);assert.match(detailedNoteTemplate('referral','en'),/specific reason/);
});
test('an unchanged inserted scaffold cannot enable a paid generation, while added physician information including parenthesized notes can',()=>{
 for(const lang of LIVE_LANGS)for(const kind of EXTENSION_KINDS){const template=detailedNoteTemplate(kind,lang);assert.equal(hasNoteEvidence(template,template),false);assert.equal(hasNoteEvidence(' \n'+template.replace(/\n/g,'\r\n')+'\n ',template),false);assert.equal(hasNoteEvidence(template+'\nSYNTHETIC physician supplied observation',template),true);}
 assert.equal(noteEvidence('Heading:\n(helper)\n(SYNTHETIC patient reports cough)','Heading:\n(helper)'), 'Heading:\n(SYNTHETIC patient reports cough)');
 assert.equal(hasNoteEvidence('(SYNTHETIC patient reports cough)','Heading:\n(helper)'),true);assert.equal(hasNoteEvidence('','Header:'),false);
 const reviewed=noteSource({...blank(),notes:'СИНТЕТИЧЕСКАЯ ПРОВЕРКА: выписка обсуждалась.',singleInput:true},detailedNoteTemplate('initial','ru')).split('Current source information:')[1];assert.match(reviewed,/выписка обсуждалась/);assert.doesNotMatch(reviewed,/пациент сообщил|со слов пациента|reported by the patient/i);
});
test('only an untouched empty old scaffold upgrades; existing notes, generated documents and personal forms are not rewritten',()=>{
 const original=blank(),upgraded=upgradeEmptyNoteTemplate(original);assert.notEqual(upgraded,original);assert.equal(upgraded.template,detailedNoteTemplate('initial','ru'));assert.deepEqual(upgraded.document,original.document);assert.match(original.template!,/Анамнез и сообщённые симптомы/);
 for(const patch of [{notes:'SYNTHETIC handwritten note'},{transcript:'SYNTHETIC transcript'},{template:'SYNTHETIC personal headings'},{region:'SYNTHETIC clinic'},{form:{name:'SYNTHETIC.docx',data:'AA=='}},{document:{...original.document,sourceSnapshot:'SYNTHETIC evidence'}},{document:{...original.document,sections:[{id:'free-note',title:'SYNTHETIC',text:'SYNTHETIC generated result'}]}}]){const value={...blank(),...patch};assert.equal(upgradeEmptyNoteTemplate(value),value);}
});
test('scribe remains compatible as a stored kind but is labelled as a free-form note rather than a competing dictation workflow',()=>{for(const lang of LIVE_LANGS){assert.doesNotMatch(extensionCopy(lang,'scribe'),/AI Scribe/);assert.ok(extensionCopy(lang,'scribe').trim());}});
