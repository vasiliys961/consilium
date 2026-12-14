import {extensionSource,type ExtensionKind,type ExtensionState} from './catalog.ts';
import {noteEvidence} from './note-templates.ts';
import {initialNoteEvidence,initialNoteStructure} from './initial-note-source.ts';
import {stripNoteTemplateHelp} from './note-template-workflow.ts';
import {noteCountryName} from './country-note-templates.ts';
import {noteSetting} from './physician-context.ts';
import {readyNoteTemplate} from './ready-note-templates.ts';
import type {ProtocolDocument} from '../protocol/document.ts';
export const NOTE_MODELS=['haiku','sonnet','opus'] as const;
export type NoteModel=typeof NOTE_MODELS[number];
export const noteModel=(value:unknown):value is NoteModel=>NOTE_MODELS.includes(value as NoteModel);
export function defaultNoteTemplate(kind:ExtensionKind,locale:string){return readyNoteTemplate(kind,locale);}
export function noteInput(value:ExtensionState){return value.singleInput?value.notes:[value.notes,value.transcript].filter(Boolean).join('\n\n');}
export function noteText(document:ProtocolDocument){return document.sections.length===1&&document.sections[0].id==='free-note'?document.sections[0].text:document.sections.filter(section=>section.text.trim()).map(section=>section.title+'\n'+section.text).join('\n\n');}
/** Editing the continuous note invalidates the old section-level claim references. */
export function editNote(document:ProtocolDocument,text:string,title:string):ProtocolDocument{return {...document,edited:true,sections:[{id:'free-note',title,text,sourceIds:[]}]};}
export function insertNoteText(text:string,range:{start:number;end:number}|undefined,insert:string){const start=Math.max(0,Math.min(text.length,range?.start??text.length)),end=Math.max(start,Math.min(text.length,range?.end??start));return text.slice(0,start)+insert+text.slice(end);}
export function noteInputEvidence(value:ExtensionState,template=value.template??defaultNoteTemplate(value.kind,value.locale)){return value.templateInput?stripNoteTemplateHelp(noteInput(value),template,value.kind,value.locale):noteEvidence(noteInput(value),template);}
/** New template notes send only the current edited text/structure; the discarded original never returns to the model. Legacy notes retain their previous review contract. */
export function noteSource(value:ExtensionState,template:string){
 if(typeof template!=='string'||template.length>30000)throw Error('template_size');
 const content=noteInputEvidence(value,template),initial=value.kind==='initial'&&value.templateInput;const evidence=extensionSource({notes:initial?initialNoteEvidence(content,template):content,transcript:value.templateInput?'':value.transcript});
 if(!evidence.trim())return '';
 const currentHeadings=content.split(/\r?\n/).filter(line=>/[:：]$/.test(line.trim())&&line.trim().length<160).join('\n');const visibleStructure=initial?initialNoteStructure(content,template):value.templateInput?(!value.structureFromTemplate&&currentHeadings||template.split(/\r?\n/).filter(line=>/[:：]$/.test(line.trim())&&line.trim().length<160).join('\n')):template;
 const output=noteSetting(value.noteCountry,value.locale,value.kind)+'\nDocument locale/organisation style (not evidence of legal compliance): '+([value.noteCountry&&value.noteCountry!=='international'?noteCountryName(value.noteCountry,'en').toLowerCase():'',value.region??''].filter(Boolean).join(' · '))+'\nInput acceptance: '+(value.templateAccepted?'Physician accepted this template for the current note. Retained non-empty clinical statements are supplied findings; unfilled placeholders and helper instructions are not findings.':'Current physician input; do not infer unspecified findings.')+'\nStrictly preserve template structure: '+(value.strictTemplate===false?'no':'yes')+'\nDocument template — heading structure only; current retained text below supplies the findings:\n'+visibleStructure+'\n\nCurrent source information:\n'+evidence;
 if(output.length>100000)throw Error('source_size');return output;
}
