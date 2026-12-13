import type {ExtensionState} from './catalog.ts';
import type {ConsultReply} from '../../lib/specialist-options.ts';
import {TRANSCRIPT_LIMIT,QUESTION_MARKER} from '../../lib/specialist-profiles.ts';
import {publicReferenceUrl} from '../../lib/reference-types.ts';
import {noteInputEvidence,noteText,noteSource,defaultNoteTemplate,editNote} from './note.ts';
import {noteCopy} from './note-copy.ts';
import {noteChanges,applyNoteProposal} from './note-update.ts';
export type NoteClinical={source:string;reply:ConsultReply};
export function noteClinicalSource(value:ExtensionState){
 if(value.kind!=='initial')throw Error('clinical_initial_only');const text=noteInputEvidence(value);
 const source='[PHYSICIAN NOTES]\n'+text+(value.region?.trim()?'\nGuideline jurisdiction explicitly supplied by physician: '+value.region.trim():'')+'\n\n'+QUESTION_MARKER+noteCopy(value.locale,'clinicalQuestion');
 if(source.length>TRANSCRIPT_LIMIT)throw Error('clinical_source_size');return source;
}
/** Existing specialist route supplies searched evidence; the clinical output stays a labelled proposal until accepted. */
export function prepareClinicalNoteProposal(current:ExtensionState,reply:ConsultReply,source:string):ExtensionState{
 if(current.kind!=='initial'||!reply.text?.trim()||reply.text.length>48000||!Array.isArray(reply.sources))throw Error('clinical_result');
 const old=noteText(current.document),sources=reply.sources.map((item,i)=>'['+(i+1)+'] '+item.title+(item.year?' · '+item.year:'')+(publicReferenceUrl(item.url)?' · '+publicReferenceUrl(item.url):'')).join('\n');
 const proposed=old+'\n\n'+noteCopy(current.locale,'clinicalProposalTitle')+'\n'+reply.text+'\n\n'+noteCopy(current.locale,'clinicalSources')+'\n'+(sources||noteCopy(current.locale,'clinicalNoSources'))+'\n\n'+noteCopy(current.locale,'clinicalReview');
 return {...current,noteProposal:{operation:'clinical',clinical:{source,reply},documentId:current.document.id,source:noteSource(current,current.template??defaultNoteTemplate(current.kind,current.locale)),currentText:old,generatedText:proposed,document:editNote(current.document,proposed,current.document.sections[0].title),usage:current.usage,pieces:noteChanges(old,old,proposed)}};
}

/** The explicit clinical action inserts an editable labelled addendum; it never replaces physician text. */
export function insertClinicalNoteReply(current:ExtensionState,reply:ConsultReply,source:string):ExtensionState{
 if(current.kind!=='initial')throw Error('clinical_result');
 if(current.noteProposal||!noteText(current.document).trim())throw Error('clinical_pending');
 if(current.noteClinical?.source===source&&current.noteClinical.reply.text===reply.text&&noteText(current.document).includes(reply.text))return current;
 return applyNoteProposal(prepareClinicalNoteProposal(current,reply,source));
}
