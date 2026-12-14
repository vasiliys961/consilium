'use client';
import {SpeechDictationInput} from './speech-dictation-input';
import {useWorkspaceLanguage} from './workspace-language';
/** Compatibility for existing callers; recognition is now explicitly requested OpenRouter STT. */
export function LocalWhisperInput(props:{disabled:boolean;onBeforeStart:()=>void|((text:string)=>void);onText:(text:string)=>void;onBusy:(busy:boolean)=>void;hint?:string}){const {language}=useWorkspaceLanguage();return <SpeechDictationInput locale={language} disabled={props.disabled} onBeforeStart={props.onBeforeStart} onText={props.onText} onBusy={props.onBusy}/>;}
