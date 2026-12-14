import type {ExtensionState} from './catalog.ts';
import {noteText,editNote} from './note.ts';
import {plainNoteText} from './note-text-format.ts';
import {retainProtocolLayout} from './layout.ts';

export type ExtensionVersion=Omit<ExtensionState,'previousVersions'> & {savedAt:string};
function snapshot(value:ExtensionState):ExtensionVersion{
 const {previousVersions:_,...current}=value;
 return structuredClone({...current,savedAt:new Date().toISOString()});
}
/** Called only after a successful, validated response; cancellation never changes the draft. */
export function applyGeneratedExtension(current:ExtensionState,generated:Pick<ExtensionState,'document'|'usage'>,source:string):ExtensionState{
 const hasText=current.document.sections.some(section=>section.text.trim());
 return {...current,noteFinalizedAt:undefined,document:{...retainProtocolLayout(current.document,generated.document),id:current.document.id,created:current.document.created,extensionSource:{notes:current.notes,transcript:current.transcript,generatedFrom:source,...(current.template!==undefined?{template:current.template}:{})}},usage:generated.usage,generatedFrom:source,
  previousVersions:hasText?[...(current.previousVersions??[]),snapshot(current)]:current.previousVersions};
}
/** Restoring a local version retains the current document as well. */
export function restoreExtensionVersion(current:ExtensionState,index:number):ExtensionState{
 const version=current.previousVersions?.[index];if(!version)throw Error('version_not_found');
 const {savedAt:_,...restored}=structuredClone(version);
 return {...restored,noteEpoch:current.noteEpoch,localPatient:current.localPatient,previousVersions:[...(current.previousVersions??[]),snapshot(current)]};
}

/** Explicit local presentation cleanup. It never calls a model or overwrites a pending review. */
export function cleanNoteFormatting(current:ExtensionState):ExtensionState{
 if(current.noteProposal)throw Error('proposal_pending');const before=noteText(current.document),text=plainNoteText(before);if(text===before)return current;
 return {...current,document:editNote(current.document,text,current.document.sections[0]?.title??''),previousVersions:[...(current.previousVersions??[]),snapshot(current)]};
}
