'use client';
import {SpeechDictationInput} from './ConciliumDictation';
export default function VoiceInput({onTranscript,disabled=false,className='',placeholder=''}:{onTranscript:(text:string)=>void;disabled?:boolean;className?:string;placeholder?:string}){return <div className={className}><SpeechDictationInput locale={'ru'} disabled={disabled} onText={onTranscript}/></div>;}
