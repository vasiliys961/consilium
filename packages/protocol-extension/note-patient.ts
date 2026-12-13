import type {ExtensionState} from './catalog.ts';
import {plainNoteText} from './note-text-format.ts';
import {noteCopy} from './note-copy.ts';
/** Local patient details are added only to explicit exports, never to a model source. */
export function noteExportText(value:ExtensionState,text:string){const patient=value.localPatient;const lines=[patient?.name?.trim()?noteCopy(value.locale,'patientName')+': '+patient.name.trim():'',patient?.birthDate?.trim()?noteCopy(value.locale,'patientBirthDate')+': '+patient.birthDate.trim():'',patient?.identifier?.trim()?noteCopy(value.locale,'patientIdentifier')+': '+patient.identifier.trim():''].filter(Boolean);return [...lines,plainNoteText(text)].filter(Boolean).join('\n\n');}
