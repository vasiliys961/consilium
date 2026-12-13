import test from 'node:test';import assert from 'node:assert/strict';
import {packDocxParts,createProtocolDocx} from '../packages/protocol/docx.ts';
import {catalogZip} from '../packages/intake/zip.ts';
import {readNoteTemplateImport} from './protocol-note-templates.ts';
import {fillNoteForm} from '../packages/protocol-extension/docx-form.ts';
import {applyNoteInputTemplate} from '../packages/protocol-extension/ready-note-templates.ts';
import {acceptNoteTemplate} from '../packages/protocol-extension/note-template-workflow.ts';
import {noteSource,editNote,noteText} from '../packages/protocol-extension/note.ts';
import {noteExportText} from '../packages/protocol-extension/note-patient.ts';import {redactText} from '../packages/intake/redact.ts';
import type {ExtensionState} from '../packages/protocol-extension/catalog.ts';
const p=(text:string)=>'<w:p><w:r><w:t>'+text+'</w:t></w:r></w:p>';
const parts=(body:string,header:string,footer:string)=>({
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:headerReference xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="h"/><w:footerReference xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="f"/></w:sectPr></w:body></w:document>',
 'word/_rels/document.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="h" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="f" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>',
 'word/header1.xml':'<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+p(header)+'</w:hdr>',
 'word/footer1.xml':'<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+p(footer)+'</w:ftr>',
});
const allText=async(bytes:Uint8Array)=>(await Promise.all(catalogZip(bytes,'full').map(async entry=>{const bytes=await entry.open();assert.ok(bytes);return new TextDecoder().decode(bytes);}))).join('\n');
test('completed DOCX example drops distinct old body/table/header/footer markers from exact reviewed source and every exported part; original bytes never become a blank',async()=>{
 const markers=['SYNTHETIC_OLD_BODY','SYNTHETIC_OLD_TABLE','SYNTHETIC_OLD_HEADER','SYNTHETIC_OLD_FOOTER'];
 const bytes=packDocxParts(parts(p('Reason:')+p(markers[0]+': SYNTHETIC OLD DIAGNOSIS')+'<w:tbl><w:tr><w:tc>'+p('Examination:')+p(markers[1]+': SYNTHETIC OLD TABLE DIAGNOSIS')+'</w:tc></w:tr></w:tbl>',markers[2],markers[3]));
 const imported=await readNoteTemplateImport(new File([new Uint8Array(bytes)],'SYNTHETIC completed example.docx'),{kind:'initial',locale:'en',example:true});assert.equal(imported.form,undefined);assert.match(imported.text,/Reason:\n___/);assert.match(imported.text,/Examination:\n___/);assert.doesNotMatch(imported.text,/OLD DIAGNOSIS|OLD TABLE DIAGNOSIS/);
 const blank:ExtensionState={version:1,kind:'initial',locale:'en',notes:'',transcript:'',document:{id:'SYNTHETIC',kind:'encounter',created:'2026-12-13',locale:'en',sections:[{id:'free-note',title:'SYNTHETIC',text:''}]}};
 const current=acceptNoteTemplate(applyNoteInputTemplate(blank,imported.text,imported.form,false));current.notes='Reason:\nSYNTHETIC new encounter only.\nExamination:\nTemperature not measured.';const exact=redactText(noteSource(current,current.template!)).text;
 current.document=editNote(current.document,'SYNTHETIC newly formatted document. Temperature not measured.','SYNTHETIC');const exported=createProtocolDocx({title:'SYNTHETIC',text:noteExportText(current,noteText(current.document)),locale:'en'});const xml=await allText(exported);
 for(const marker of markers){assert.ok(!imported.text.includes(marker));assert.ok(!exact.includes(marker));assert.ok(!xml.includes(marker));}assert.equal(current.form,undefined);assert.equal(current.useForm,false);assert.ok(!catalogZip(exported,'full').some(entry=>/header|footer/.test(entry.name)));
});
test('a genuine empty Word blank is handled separately and retains letterhead/table/footer while inserting only the current physician draft',async()=>{
 const bytes=packDocxParts(parts(p('{{NOTE}}')+'<w:tbl><w:tr><w:tc>'+p('SYNTHETIC_BLANK_TABLE')+'</w:tc></w:tr></w:tbl>','SYNTHETIC_BLANK_LETTERHEAD','SYNTHETIC_BLANK_FOOTER'));
 const imported=await readNoteTemplateImport(new File([new Uint8Array(bytes)],'SYNTHETIC blank.docx'),{kind:'initial',locale:'en',example:false});assert.ok(imported.form);assert.equal(imported.form.slot,0);
 const exported=await fillNoteForm(Uint8Array.from(atob(imported.form.data),c=>c.charCodeAt(0)),'SYNTHETIC_CURRENT_DRAFT','en',imported.form.slot);const xml=await allText(exported);for(const retained of ['SYNTHETIC_BLANK_TABLE','SYNTHETIC_BLANK_LETTERHEAD','SYNTHETIC_BLANK_FOOTER','SYNTHETIC_CURRENT_DRAFT'])assert.ok(xml.includes(retained));assert.ok(!xml.includes('{{NOTE}}'));
});
