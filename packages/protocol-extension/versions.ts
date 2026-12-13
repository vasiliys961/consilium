import type {ExtensionState} from './catalog.ts';
import {retainProtocolLayout} from './layout.ts';

export type ExtensionVersion=Omit<ExtensionState,'previousVersions'> & {savedAt:string};
function snapshot(value:ExtensionState):ExtensionVersion{
 const {previousVersions:_,...current}=value;
 return structuredClone({...current,savedAt:new Date().toISOString()});
}
/** Called only after a successful, validated response; cancellation never changes the draft. */
export function applyGeneratedExtension(current:ExtensionState,generated:Pick<ExtensionState,'document'|'usage'>,source:string):ExtensionState{
 const hasText=current.document.sections.some(section=>section.text.trim());
 return {...current,document:{...retainProtocolLayout(current.document,generated.document),id:current.document.id,created:current.document.created,extensionSource:{notes:current.notes,transcript:current.transcript,generatedFrom:source,...(current.template!==undefined?{template:current.template}:{})}},usage:generated.usage,generatedFrom:source,
  previousVersions:hasText?[...(current.previousVersions??[]),snapshot(current)]:current.previousVersions};
}
/** Restoring a local version retains the current document as well. */
export function restoreExtensionVersion(current:ExtensionState,index:number):ExtensionState{
 const version=current.previousVersions?.[index];if(!version)throw Error('version_not_found');
 const {savedAt:_,...restored}=structuredClone(version);
 return {...restored,noteEpoch:current.noteEpoch,localPatient:current.localPatient,previousVersions:[...(current.previousVersions??[]),snapshot(current)]};
}
