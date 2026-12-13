import {redactText} from '../intake/redact.ts';
import {noteText,editNote,insertNoteText} from './note.ts';
import type {ExtensionState} from './catalog.ts';
/** Shared deterministic identifier masking runs locally before any draft/transcript persistence or LLM review. */
export function cleanNoteDictation(text:string){return redactText(text);}
export type NoteSelection={documentId:string;source:string;start:number;end:number;text:string};
/** DOM selection offsets and JS strings both use UTF-16; repeated phrases never select another occurrence. */
export function selectedNote(documentId:string,source:string,start:number,end:number):NoteSelection|null{
 if(!documentId||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>source.length||end<=start)return null;
 return {documentId,source,start,end,text:source.slice(start,end)};
}
/** Recognition may finish later: reject any changed document instead of guessing a new insertion point. */
export function applyNoteDictation(state:ExtensionState,selection:NoteSelection,text:string,title:string):ExtensionState{
 text=cleanNoteDictation(text).text;
 const current=noteText(state.document);
 if(state.document.id!==selection.documentId||current!==selection.source||!selectedNote(selection.documentId,current,selection.start,selection.end)||current.slice(selection.start,selection.end)!==selection.text||!text.trim())throw Error('selection_changed');
 const {previousVersions:_,...snapshot}=state;
 return {...state,document:editNote(state.document,insertNoteText(current,selection,text.trim()),title),transcript:[state.transcript,text.trim()].filter(Boolean).join('\n\n'),previousVersions:[...(state.previousVersions??[]),structuredClone({...snapshot,savedAt:new Date().toISOString()})]};
}
