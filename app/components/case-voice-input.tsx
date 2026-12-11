'use client';
import {useEffect,useRef,useState} from 'react';
import {recordConsultQuestion} from '@/lib/consult-recording';
import {requestStreamedJson} from '@/lib/analysis-stream';
import {useWorkspaceLanguage} from './workspace-language';
import type {ReviewedInput} from '@/lib/privacy-types';

/** One explicit approval for the next clip; stopping transcribes, never submits a clinical question. */
export function CaseVoiceInput({disabled=false,onText}:{disabled?:boolean;onText:(text:string)=>void}){
 const {language}=useWorkspaceLanguage();
 const ru=language==='ru';
 const [consent,setConsent]=useState(false),[clip,setClip]=useState<string>(),[state,setState]=useState<'idle'|'opening'|'recording'|'transcribing'>('idle'),[error,setError]=useState('');
 const active=useRef<AbortController>(),finish=useRef<()=>void>();
 const recipient=useRef(onText);recipient.current=onText;
 function cancel(){active.current?.abort();active.current=undefined;finish.current=undefined;setState('idle');setConsent(false);setClip(undefined);}
 useEffect(()=>()=>{active.current?.abort();},[]);
 useEffect(()=>{if(disabled)cancel();},[disabled]);
 async function transcribe(audio:string,request:AbortController){
  setState('transcribing');setError('');
  try{
   request.signal.throwIfAborted();
   // The checkbox approved exactly this clip. The server still prepares and signs its exact content.
   const response=await fetch('/api/privacy/prepare',{method:'POST',headers:{'Content-Type':'application/json'},signal:request.signal,body:JSON.stringify({body:{speech:{audio},locale:language,externalSearch:false},finalize:true,allowAudio:true})});
   if(!response.ok)throw Error('prepare');
   const prepared=await response.json();
   if(!prepared.token||!prepared.body?.speech?.audio)throw Error('approval');
   const reviewed:ReviewedInput={...prepared.body,privacy:{consent:true,token:prepared.token}};
   request.signal.throwIfAborted();
   const result=await requestStreamedJson<{text:string}>('/api/specialist-chat',{intent:'transcribe',reviewed},{signal:request.signal});
   request.signal.throwIfAborted();
   if(!result.text?.trim())throw Error('empty');
   recipient.current(result.text.trim());setClip(undefined);
  }catch{if(!request.signal.aborted)setError(ru?'Не удалось распознать речь. Запись сохранена для повторной попытки.':'Speech recognition failed. You can retry this recording.');}
  finally{if(active.current===request){active.current=undefined;finish.current=undefined;setState('idle');}}
 }
 async function record(){
  if(finish.current){finish.current();return;}
  if(active.current||disabled||!consent)return;
  if(!navigator.mediaDevices?.getUserMedia){setError(ru?'Микрофон недоступен в этом браузере. Откройте приложение через localhost или HTTPS в Chrome, Edge или Safari.':'Microphone unavailable. Open the app using localhost or HTTPS in Chrome, Edge or Safari.');return;}
  const request=new AbortController();active.current=request;setError('');setClip(undefined);setConsent(false);setState('opening');
  try{
   const stop=await recordConsultQuestion(request.signal,audio=>{
    if(request.signal.aborted)return;
    finish.current=undefined;
    if(audio){setClip(audio);void transcribe(audio,request);}
    else{active.current=undefined;setState('idle');setError(ru?'Запись слишком короткая. Повторите диктовку.':'Recording too short. Please try again.');}
   });
   if(active.current===request){finish.current=stop;setState('recording');}
  }catch{if(!request.signal.aborted){cancel();setError(ru?'Не удалось включить микрофон. Проверьте разрешение сайта и выбранный микрофон в системе.':'Could not start the microphone. Check site permission and your system input device.');}}
 }
 return <section aria-label={ru?'Голосовой ввод':'Voice input'}>
  {state==='idle'&&<label><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/>{ru?'Разрешаю запись и отправку следующей диктовки через OpenRouter для распознавания. После остановки текст появится в поле; распознавание платное.':'I approve recording and sending my next dictation through OpenRouter for paid speech recognition. Stopping adds editable text to the field.'}</label>}
  <button type="button" disabled={disabled||state==='opening'||state==='transcribing'||(state==='idle'&&!consent)} onClick={()=>void record()}>{state==='recording'?(ru?'Остановить и добавить текст':'Stop and add text'):(ru?'Ввести голосом':'Dictate')}</button>
  {state!=='idle'&&<button type="button" onClick={cancel}>{ru?'Отмена':'Cancel'}</button>}
  {clip&&state==='idle'&&<div><audio controls src={'data:audio/wav;base64,'+clip}/><button type="button" disabled={disabled} onClick={()=>{const request=new AbortController();active.current=request;void transcribe(clip,request);}}>{ru?'Повторить распознавание':'Retry transcription'}</button><button type="button" onClick={cancel}>{ru?'Удалить запись':'Discard recording'}</button></div>}
  <p role="status" aria-live="polite">{state==='opening'?(ru?'Включаем микрофон…':'Opening microphone…'):state==='recording'?(ru?'Идёт запись, до 20 секунд…':'Recording, up to 20 seconds…'):state==='transcribing'?(ru?'Распознаём речь…':'Transcribing…'):error}</p>
 </section>;
}
