import type {ExtensionState} from './catalog.ts';
import type {ConsultReply} from '../../lib/specialist-options.ts';
import {TRANSCRIPT_LIMIT,QUESTION_MARKER} from '../../lib/specialist-profiles.ts';
import {publicReferenceUrl} from '../../lib/reference-types.ts';
import {noteInputEvidence,noteText,noteSource,defaultNoteTemplate,editNote} from './note.ts';
import {plainNoteText} from './note-text-format.ts';
import {noteCopy} from './note-copy.ts';
import {noteSetting,physicianRole} from './physician-context.ts';
import {noteCountryName} from './country-note-templates.ts';
import {noteChanges,applyNoteProposal} from './note-update.ts';
const currentCountry=(value:ExtensionState)=>value.noteCountry&&value.noteCountry!=='international'?noteCountryName(value.noteCountry,'en').toLowerCase():'';
export type NoteClinical={source:string;reply:ConsultReply};
export function noteClinicalSource(value:ExtensionState){
 if(value.kind!=='initial')throw Error('clinical_initial_only');const text=noteInputEvidence(value);
 const draft=noteText(value.document).trim();const jurisdiction=[currentCountry(value),value.region?.trim()].filter(Boolean).join(' · ');const source=noteSetting(value.noteCountry,value.locale,value.kind)+'\n[PHYSICIAN NOTES]\n'+text+(draft?'\n\n[CURRENT UNSIGNED PHYSICIAN DRAFT]\n'+draft+'\nManual corrections in this current draft must be considered. Explicitly flag discrepancies with the notes. Labelled AI proposals are not patient findings or physician orders.':'')+(jurisdiction?'\nGuideline jurisdiction explicitly supplied by physician: '+jurisdiction:'')+'\n\n'+QUESTION_MARKER+physicianRole(value.noteCountry??'international',value.locale,value.kind,true)+'\n'+noteCopy(value.locale,'clinicalQuestion')+'\nReturn this protocol addendum as plain text: headings without Markdown hashes or emphasis markers. Keep numbered lists, citation numbers and source URLs.';
 if(source.length>TRANSCRIPT_LIMIT)throw Error('clinical_source_size');return source;
}
/** Existing specialist route supplies searched evidence; the clinical output stays a labelled proposal until accepted. */
export function prepareClinicalNoteProposal(current:ExtensionState,reply:ConsultReply,source:string):ExtensionState{
 if(current.kind!=='initial'||!reply.text?.trim()||reply.text.length>48000||!Array.isArray(reply.sources))throw Error('clinical_result');
 const clinicalText=plainNoteText(reply.text).trim();if(!clinicalText)throw Error('clinical_result');
 const old=noteText(current.document),sources=reply.sources.map((item,i)=>'['+(i+1)+'] '+item.title+(item.year?' · '+item.year:'')+(publicReferenceUrl(item.url)?' · '+publicReferenceUrl(item.url):'')).join('\n');
 const proposed=old+'\n\n'+noteCopy(current.locale,'clinicalProposalTitle')+'\n'+clinicalText+'\n\n'+noteCopy(current.locale,'clinicalSources')+'\n'+(sources||noteCopy(current.locale,'clinicalNoSources'))+'\n\n'+noteCopy(current.locale,'clinicalReview');
 return {...current,noteProposal:{operation:'clinical',clinical:{source,reply},documentId:current.document.id,source:noteSource(current,current.template??defaultNoteTemplate(current.kind,current.locale)),currentText:old,generatedText:proposed,document:editNote(current.document,proposed,current.document.sections[0].title),usage:current.usage,pieces:noteChanges(old,old,proposed)}};
}

/** The explicit clinical action inserts an editable labelled addendum; it never replaces physician text. */
export function insertClinicalNoteReply(current:ExtensionState,reply:ConsultReply,source:string):ExtensionState{
 if(current.kind!=='initial')throw Error('clinical_result');
 if(current.noteProposal||!noteText(current.document).trim())throw Error('clinical_pending');
 if(current.noteClinical?.source===source&&current.noteClinical.reply.text===reply.text&&noteText(current.document).includes(plainNoteText(reply.text).trim()))return current;
 return applyNoteProposal(prepareClinicalNoteProposal(current,reply,source));
}
