'use client';
import {SpeechDictationInput} from './ConciliumDictation';
import {getClientLocale} from '@/lib/i18n/client';
export default function VoiceInput({onTranscript,disabled=false,className='',placeholder=''}:{onTranscript:(text:string)=>void;disabled?:boolean;className?:string;placeholder?:string}){return <div className={className}><SpeechDictationInput locale={getClientLocale()} disabled={disabled} onText={onTranscript}/></div>;}
