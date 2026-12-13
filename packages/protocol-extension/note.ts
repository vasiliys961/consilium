import {extensionSource,type ExtensionKind,type ExtensionState} from './catalog.ts';
import {noteEvidence,detailedNoteTemplate} from './note-templates.ts';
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
export function noteInputEvidence(value:ExtensionState,template=value.template??defaultNoteTemplate(value.kind,value.locale)){return noteEvidence(noteInput(value),value.templateInput?detailedNoteTemplate(value.kind,value.locale):template);}
/** New template notes send only the current edited text/structure; the discarded original never returns to the model. Legacy notes retain their previous review contract. */
export function noteSource(value:ExtensionState,template:string){
 if(typeof template!=='string'||template.length>30000)throw Error('template_size');
 const content=noteInputEvidence(value,template);const evidence=extensionSource({notes:content,transcript:value.templateInput?'':value.transcript});
 if(!evidence.trim())return '';
 const visibleStructure=value.templateInput?content.split(/\r?\n/).filter(line=>/[:：]$/.test(line.trim())&&line.trim().length<160).join('\n'):template;
 const output='Document locale/organisation style (not evidence of legal compliance): '+(value.region??'')+'\nStrictly preserve template structure: '+(value.strictTemplate===false?'no':'yes')+'\nDocument template — structure and examples only, NOT patient findings:\n'+visibleStructure+'\n\nCurrent source information:\n'+evidence;
 if(output.length>100000)throw Error('source_size');return output;
}
