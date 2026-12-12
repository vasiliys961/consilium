'use client';
import {useEffect,useRef,useState} from 'react';
import {recordConsultQuestion} from '@/lib/consult-recording';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {useWorkspaceLanguage} from './workspace-language';

/** One explicit approval for the next clip; stopping transcribes, never submits a clinical question. */
export function CaseVoiceInput({disabled=false,onText,onUsage}:{disabled?:boolean;onText:(text:string)=>void;onUsage?:(receipt:{id:string;at:string;model:string;costUsd:number|null})=>void}){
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
   // The REQUIRED checkbox still approves exactly the next clip. Reuse the
   // dedicated STT route and exact-byte signature instead of a chat model.
   const bytes=Uint8Array.from(atob(audio.replace(/^data:audio\/wav;base64,/,'')),letter=>letter.charCodeAt(0));
   const form=new FormData();form.append('file',new File([bytes],'dictation.wav',{type:'audio/wav'}));form.append('language',language);form.append('consent','yes');
   const approval=await fetch('/api/protocol/extended/audio-review',{method:'POST',body:form,signal:request.signal});const ticket=await approval.json();if(!approval.ok||typeof ticket.token!=='string')throw Error('approval');
   const response=await fetch('/api/protocol/extended/transcribe',{method:'POST',headers:{'x-concilium-privacy-audio':ticket.token},body:form,signal:request.signal});const result=await response.json();if(!response.ok)throw Error('transcribe');
   request.signal.throwIfAborted();
   if(!result.text?.trim())throw Error('empty');
   recipient.current(result.text.trim());onUsage?.({id:crypto.randomUUID(),at:new Date().toISOString(),model:result.model,costUsd:typeof result.costUsd==='number'?result.costUsd:null});setClip(undefined);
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
  {state==='idle'&&<label><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/>{caseDialogueCopy(language,'voiceConsent')}</label>}
  <button type="button" disabled={disabled||state==='opening'||state==='transcribing'||(state==='idle'&&!consent)} onClick={()=>void record()}>{state==='recording'?(ru?'Остановить и добавить текст':'Stop and add text'):(ru?'Ввести голосом':'Dictate')}</button>
  {state!=='idle'&&<button type="button" onClick={cancel}>{ru?'Отмена':'Cancel'}</button>}
  {clip&&state==='idle'&&<div><audio controls src={'data:audio/wav;base64,'+clip}/><button type="button" disabled={disabled} onClick={()=>{const request=new AbortController();active.current=request;void transcribe(clip,request);}}>{ru?'Повторить распознавание':'Retry transcription'}</button><button type="button" onClick={cancel}>{ru?'Удалить запись':'Discard recording'}</button></div>}
  <p role="status" aria-live="polite">{state==='opening'?(ru?'Включаем микрофон…':'Opening microphone…'):state==='recording'?(ru?'Идёт запись, до 20 секунд…':'Recording, up to 20 seconds…'):state==='transcribing'?(ru?'Распознаём речь…':'Transcribing…'):error}</p>
 </section>;
}
