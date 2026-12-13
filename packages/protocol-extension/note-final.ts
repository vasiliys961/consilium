import type {ExtensionState} from './catalog.ts';
import {extensionSource} from './catalog.ts';
import {noteText} from './note.ts';
import {noteSetting} from './physician-context.ts';
/** Final editing uses only the current right document. Separate local patient fields and old left notes are excluded. */
export function noteFinalSource(value:ExtensionState){
 const text=noteText(value.document).trim();if(!text)throw Error('final_note_empty');
 const headings=text.split(/\r?\n/).filter(line=>/[:：]$/.test(line.trim())&&line.trim().length<160).join('\n');
 const source=noteSetting(value.noteCountry,value.locale,value.kind)+'\n[FINAL EDITORIAL REVISION]\nDocument template — current document structure only:\n'+headings+'\n\nCurrent source information:\n'+extensionSource({notes:text,transcript:''});
 if(source.length>100000)throw Error('source_size');return source;
}
