'use client';
import {SpeechDictationInput} from './speech-dictation-input';
import {useWorkspaceLanguage} from './workspace-language';
import type {SttReceipt} from '@/lib/stt-client';
/** Recording is local; the explicit paid recognition button sends only that selected recording. */
export function CaseVoiceInput({disabled=false,onText,onUsage}:{disabled?:boolean;onText:(text:string)=>void;onUsage?:(receipt:SttReceipt)=>void}){const {language}=useWorkspaceLanguage();return <SpeechDictationInput locale={language} disabled={disabled} onText={onText} onUsage={onUsage}/>;}
