import {extendedProtocolPost} from './protocol-extension-http.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {openReadyNoteInput} from '../packages/protocol-extension/ready-note-templates.ts';
import {acceptNoteTemplate} from '../packages/protocol-extension/note-template-workflow.ts';
import {noteSource,noteText,editNote} from '../packages/protocol-extension/note.ts';
import {emptyNoteFields} from '../packages/protocol-extension/note-text-format.ts';
import {noteTemplateLines} from '../packages/protocol-extension/note-template-display.ts';
import {insertClinicalNoteReply,noteClinicalSource} from '../packages/protocol-extension/note-clinical.ts';
import {applyNoteProposal} from '../packages/protocol-extension/note-update.ts';
import {generateExtendedProtocol} from './protocol-extension.ts';
import {readSpecialistRequest,consultSpecialist} from './specialist-chat.ts';
import {signPrivacy} from './privacy-ticket.ts';
import {MODELS} from './cost.ts';
import {saveNoteDocument,readSavedNotes,trashNoteDocument,readNoteTrash,restoreNoteDocument} from './protocol-note-documents.ts';
import {noteCopy} from '../packages/protocol-extension/note-copy.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
import type {ConsultReply} from './specialist-options.ts';
const state=():ExtensionState=>acceptNoteTemplate(openReadyNoteInput({version:1,kind:'initial',locale:'ru',notes:'',transcript:'',singleInput:true,document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:'ru',sections:[{id:'free-note',title:'SYNTHETIC',text:''}]}}));
const advice=(text:string,model:string=MODELS.haiku):ConsultReply=>({text,model,cost:0,usageComplete:false,sources:[],searched:true});
test('retained template text stays visible, physician edits have distinct display and deleted normal is absent from exact source',()=>{
 const value=state(),template=value.template!;value.notes=value.notes.replace('Температура нормальная.','Температуру не измерял.').replace('хрипов нет','сухие хрипы справа');
 const lines=noteTemplateLines(value.notes,template);assert.ok(lines.find(line=>line.text==='Сознание ясное.')===undefined);assert.equal(lines.find(line=>line.text==='Температуру не измерял.')?.template,false);assert.equal(lines.find(line=>line.text==='Кожа обычной окраски. Периферических отёков нет.')?.template,true);
 assert.equal(lines.map(line=>line.text).join('\n'),value.notes);const source=noteSource(value,template);assert.doesNotMatch(source,/Температура нормальная|хрипов нет/);assert.match(source,/Температуру не измерял|сухие хрипы справа/);
});
test('writing protocol retains empty headings and prioritizes specific physician observations over retained generic defaults in one explicitly selected call',async()=>{
 for(const kind of ['initial','referral'] as const){const value={...state(),kind};const returned='Осмотр:\nТемпературу не измерял. Сухие хрипы справа.\n\nКонтроль:\n';let calls=0;const result=await generateExtendedProtocol({kind,locale:'ru',source:noteSource(value,value.template!),format:'note'},{env:{OPENROUTER_API_KEY:'SYNTHETIC'},fetch:async(_url,init)=>{calls++;const body=JSON.parse(String(init?.body));assert.equal(body.model,MODELS.haiku);assert.deepEqual(body.response_format,{type:'json_object'});assert.match(body.messages[0].content,/Return a JSON object matching this schema/);assert.match(body.messages[0].content,/explicit physician observation conflicts/);assert.match(body.messages[0].content,/heading followed by a colon and empty space/);assert.doesNotMatch(body.messages[0].content,/Mark unsupported sections as not documented/);return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({text:returned})}}],usage:{prompt_tokens:10,completion_tokens:20}});}});assert.equal(calls,1);assert.equal(noteText(result!.document),returned.trim());}
});
test('replacing unchanged Haiku advice with Sonnet retains physician edits and one AI block, with previous version',()=>{
 const value=state();value.document=editNote(value.document,'SYNTHETIC physician text.\nExam: supplied fact.','SYNTHETIC');
 const first=insertClinicalNoteReply(value,advice('SYNTHETIC_HAIKU_ADVICE'),noteClinicalSource(value));first.document=editNote(first.document,noteText(first.document).replace('physician text.','physician MANUAL CORRECTION.'),'SYNTHETIC');
 const next=insertClinicalNoteReply(first,advice('SYNTHETIC_SONNET_ADVICE',MODELS.sonnet),noteClinicalSource(first));assert.equal(next.noteProposal,undefined);assert.match(noteText(next.document),/MANUAL CORRECTION/);assert.match(noteText(next.document),/SYNTHETIC_SONNET_ADVICE/);assert.doesNotMatch(noteText(next.document),/SYNTHETIC_HAIKU_ADVICE/);assert.equal(noteText(next.document).split(noteCopy('ru','clinicalProposalTitle')).length,2);assert.equal(next.previousVersions?.length,2);assert.match(noteText(next.previousVersions![1].document),/SYNTHETIC_HAIKU_ADVICE/);
});
test('manual edits inside an AI block require review; cancel and explicit conflict choices preserve the physician text and archive',()=>{
 const value=state();value.document=editNote(value.document,'SYNTHETIC physician text.','SYNTHETIC');const first=insertClinicalNoteReply(value,advice('SYNTHETIC_ORIGINAL_PLAN'),noteClinicalSource(value));const manual=noteText(first.document).replace('SYNTHETIC_ORIGINAL_PLAN','SYNTHETIC_PHYSICIAN_CHANGED_PLAN');first.document=editNote(first.document,manual,'SYNTHETIC');
 const review=insertClinicalNoteReply(first,advice('SYNTHETIC_NEW_PLAN',MODELS.opus),noteClinicalSource(first));assert.equal(noteText(review.document),manual);assert.ok(review.noteProposal?.pieces.some(piece=>!('text' in piece)&&piece.conflict&&!piece.choice));assert.throws(()=>applyNoteProposal(review),/proposal_conflict/);assert.equal(noteText({...review,noteProposal:undefined}.document),manual);
 const keep={...review,noteProposal:{...review.noteProposal!,pieces:review.noteProposal!.pieces.map(piece=>'text' in piece?piece:{...piece,choice:'current' as const})}};const applied=applyNoteProposal(keep);assert.match(noteText(applied.document),/PHYSICIAN_CHANGED_PLAN/);assert.doesNotMatch(noteText(applied.document),/SYNTHETIC_NEW_PLAN/);assert.equal(noteText(applied.previousVersions!.at(-1)!.document),manual);
});
test('Haiku is available only for the explicit reviewed initial-protocol route; planner and answer honor it without a hidden Sonnet call',async()=>{
 const value=state();value.document=editNote(value.document,'SYNTHETIC supplied findings.','SYNTHETIC');const source=noteClinicalSource(value),body={text:source,locale:'ru',sourceLocale:'ru',externalSearch:true},reviewed={...body,privacy:{consent:true,token:signPrivacy(body)}};
 const request={specialty:'universal',intent:'ask',context:'protocol-initial',depth:'detailed',model:MODELS.haiku,reviewed};const parsed=readSpecialistRequest(request);assert.ok('input' in parsed);assert.ok('error' in readSpecialistRequest({...request,context:undefined}));assert.ok('error' in readSpecialistRequest({...request,intent:'verify'}));assert.ok('error' in readSpecialistRequest({...request,reviewed:{...reviewed,text:'changed'}}));
 const models:string[]=[];if('input' in parsed){const result=await consultSpecialist(parsed.input,{OPENROUTER_API_KEY:'SYNTHETIC'},async(_url,init)=>{const body=JSON.parse(String(init?.body));models.push(body.model);return Response.json({choices:[{finish_reason:'stop',message:{content:models.length===1?JSON.stringify({complexity:'complex',topics:[],localizedTopics:[]}):'SYNTHETIC advice; no real patient'}}],usage:{prompt_tokens:10,completion_tokens:10}});});assert.equal(result.model,MODELS.haiku);assert.deepEqual(models,[MODELS.haiku,MODELS.haiku]);}
});
test('final document and versions survive local archive, recoverable trash and restore without creating a clinical case',async()=>{
 const value=state();value.noteFinalizedAt='2026-12-13T15:00:00.000Z';value.localPatient={name:'SYNTHETIC LOCAL'};value.document=editNote(value.document,'SYNTHETIC final document.\nКонтроль:','SYNTHETIC');await saveNoteDocument(value,'SYNTHETIC final template-first');const saved=(await readSavedNotes()).find(row=>row.id===value.document.id);assert.deepEqual(saved?.state,value);await trashNoteDocument(value.document.id);assert.ok(!(await readSavedNotes()).some(row=>row.id===value.document.id));assert.match(noteText((await readNoteTrash()).find(row=>row.id===value.document.id)!.state.document),/final document/);const restored=await restoreNoteDocument(value.document.id);assert.equal(restored.state.noteFinalizedAt,value.noteFinalizedAt);assert.deepEqual(restored.state.localPatient,value.localPatient);
});
test('new standalone template and completion controls are localized',()=>{for(const locale of LIVE_LANGS)for(const key of ['templateAtHand','templateWritingHint','saveFinal','finalSaved','storageHint','templateSearching','templatePreviewHint','clinicalReplaceHint'] as const){assert.ok(noteCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(noteCopy(locale,key),/[а-яё]/i);}});

test('blank template slots retain writable labels while doses, negatives, genetic symbols and supplied values stay exact',()=>{
 const raw='Контроль: ___. Исследования к контролю: ___. Связь: ___.\nАллергии:\n___\nАД: 120/80 мм рт. ст. Пульс: ___ в минуту. SpO₂: 97%.\nДоза: 500 мг; не отменять. HLA_A*02:01.\nПримечание: ___ после уточнения врача';
 const text=emptyNoteFields(raw);assert.doesNotMatch(text,/: ___|^___$/m);assert.match(text,/Контроль:\n/);assert.match(text,/Связь:\n/);assert.match(text,/АД: 120\/80 мм рт. ст/);assert.match(text,/SpO₂: 97%/);assert.match(text,/500 мг; не отменять/);assert.match(text,/HLA_A\*02:01/);assert.match(text,/после уточнения врача/);
});

test('formatter failure reports bounded diagnostic metadata without storing source text or retrying',async()=>{
 const reviewed={text:'SYNTHETIC_PRIVATE_SOURCE',locale:'en',externalSearch:false};const request=new Request('http://127.0.0.1:3257/api/protocol/extended',{method:'POST',body:JSON.stringify({kind:'referral',locale:'en',source:reviewed.text,format:'note',model:'haiku',privacyReview:{...reviewed,privacy:{consent:true,token:signPrivacy(reviewed)}}})});let calls=0;const logs:string[]=[],prior=console.warn;console.warn=(line:string)=>logs.push(line);try{const response=await extendedProtocolPost(request,async(_input,deps)=>{calls++;deps?.onFailure?.('schema_rejected');return null;});assert.equal(response.status,502);assert.equal((await response.json()).reason,'schema_rejected');assert.equal(calls,1);assert.match(logs.join(''),/referral|schema_rejected/);assert.doesNotMatch(logs.join(''),/SYNTHETIC_PRIVATE_SOURCE/);}finally{console.warn=prior;}
});
