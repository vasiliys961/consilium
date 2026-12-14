/** Original documentation structures. No third-party template prose or insurance fields. */
export const EXTENSION_TEMPLATES={
 initial:['history','medicines','allergies','examination','assessment','plan','followup','missing'],
 followup:['interval','examination','results','assessment','plan','followup','missing'],
 scribe:['history','examination','assessment','plan','followup','missing'],
 progress:['interval','examination','results','assessment','plan','disposition','missing'],
 discharge:['reason','diagnoses','course','medicines','results','instructions','followup','missing'],
 consultation:['question','history','results','examination','assessment','recommendations','missing'],
 referral:['recipient','question','history','results','medicines','urgency','attachments','missing'],
 reconciliation:['currentMedicines','newMedicines','changedMedicines','stoppedMedicines','discrepancies','missing'],
 dischargeInstructions:['diagnoses','instructions','medicines','warnings','followup','missing'],
 education:['topic','explanation','instructions','warnings','followup','missing'],
 prechart:['history','medicines','allergies','results','questions','missing'],
 results:['results','assessment','plan','followup','missing'],
 addendum:['reason','additionalFacts','correction','impact','plan','missing'],
 letter:['recipient','purpose','history','physicianDecision','requestedAction','missing'],
} as const;
export type ExtensionKind=keyof typeof EXTENSION_TEMPLATES;
export type ExtensionSection=typeof EXTENSION_TEMPLATES[ExtensionKind][number];
export const EXTENSION_KINDS=Object.keys(EXTENSION_TEMPLATES) as ExtensionKind[];
export const extensionKind=(value:unknown):value is ExtensionKind=>typeof value==='string'&&Object.hasOwn(EXTENSION_TEMPLATES,value);
export type ExtensionSources={notes:string;transcript:string};
export function extensionSource(value:ExtensionSources){
 if(typeof value.notes!=='string'||typeof value.transcript!=='string'||value.notes.length+value.transcript.length>100000)throw Error('source_size');
 const lines=(text:string,prefix:string)=>text.replace(/\r\n?/g,'\n').split('\n').filter(line=>line.trim()).map((line,index)=>`[${prefix}${index+1}] ${line}`).join('\n');
 return [value.notes.trim()?`Physician notes (documented facts and proposals must remain distinct):\n${lines(value.notes,'N')}`:'',value.transcript.trim()?`Transcript (speaker roles unverified; questions are not findings):\n${lines(value.transcript,'T')}`:''].filter(Boolean).join('\n\n');
}
export function extensionDraftKey(kind:ExtensionKind,locale:string,caseId='',documentId=''){return 'protocol-extension:v1:'+JSON.stringify([caseId||'standalone',locale,kind,documentId||'draft']);}
export type ExtensionState={templateSources?:{title:string;url:string;year?:string}[];noteCountry?:import('./country-note-templates.ts').NoteCountry;templateAccepted?:boolean;structureFromTemplate?:boolean;noteFinalizedAt?:string;noteClinicalModel?:'haiku'|'sonnet'|'opus';noteClinical?:import('./note-clinical.ts').NoteClinical;templateInput?:boolean;localPatient?:{name?:string;birthDate?:string;identifier?:string};noteName?:string;noteEpoch?:string;noteBaseline?:string;noteProposal?:import('./note-update.ts').NoteProposal;useForm?:boolean;strictTemplate?:boolean;region?:string;form?:{name:string;data:string;slot?:number};template?:string;model?:import('./note.ts').NoteModel;singleInput?:boolean;previousVersions?:import('./versions.ts').ExtensionVersion[];version:1;kind:ExtensionKind;locale:string;notes:string;transcript:string;document:import('../protocol/document.ts').ProtocolDocument;generatedFrom?:string;usage?:{model:string;billedUsd?:number;estimatedUsd:number;durationMs:number};};

export const EXTENSION_COMMON_KINDS:readonly ExtensionKind[]=['initial','followup','scribe','progress','consultation'];
