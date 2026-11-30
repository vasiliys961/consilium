'use client';
import {useEffect,useRef,useState} from 'react';
import {recordConsultQuestion} from '@/lib/consult-recording';
import {reviewBeforeSending} from '@/lib/privacy-client';
import {requestStreamedJson} from '@/lib/analysis-stream';
import {useWorkspaceLanguage} from './workspace-language';

/** Dictation only. It never launches a clinical analysis or records on mount. */
export function CaseVoiceInput({disabled=false,onText}:{disabled?:boolean;onText:(text:string)=>void}){
 const {t,language}=useWorkspaceLanguage();
 const [clip,setClip]=useState<string>(),[state,setState]=useState<'idle'|'opening'|'recording'|'transcribing'>('idle'),[error,setError]=useState('');
 const active=useRef<AbortController>(),finish=useRef<()=>void>();
 function cancel(){active.current?.abort();active.current=undefined;finish.current=undefined;setState('idle');}
 useEffect(()=>()=>{active.current?.abort();},[]);
 useEffect(()=>{if(disabled)cancel();},[disabled]);
 async function record(){
  if(finish.current){finish.current();return;}
  if(active.current||disabled)return;
  if(!navigator.mediaDevices?.getUserMedia){setError('Не удалось записать голос. Проверьте доступ к микрофону.');return;}
  const request=new AbortController();active.current=request;setError('');setState('opening');
  try{
   const stop=await recordConsultQuestion(request.signal,audio=>{
    if(request.signal.aborted)return;
    active.current=undefined;finish.current=undefined;setState('idle');
    if(audio)setClip(audio);else setError('Не удалось записать голос. Проверьте доступ к микрофону.');
   });
   if(active.current===request){finish.current=stop;setState('recording');}
  }catch{if(!request.signal.aborted){cancel();setError('Не удалось записать голос. Проверьте доступ к микрофону.');}}
 }
 async function transcribe(){
  if(!clip||active.current||disabled)return;
  const request=new AbortController();active.current=request;setState('transcribing');setError('');
  try{
   const reviewed=await reviewBeforeSending({speech:{audio:clip},locale:language,externalSearch:false},'chat-audio');
   request.signal.throwIfAborted();
   const result=await requestStreamedJson<{text:string}>('/api/specialist-chat',{intent:'transcribe',reviewed},{signal:request.signal});
   request.signal.throwIfAborted();
   if(typeof result.text!=='string'||!result.text.trim())throw Error('empty');
   onText(result.text.trim());setClip(undefined);
  }catch{if(!request.signal.aborted)setError('Не удалось расшифровать запись.');}
  finally{if(active.current===request){active.current=undefined;setState('idle');}}
 }
 return <section aria-label={t('Голосовой ввод вопроса')}>
  <button type="button" disabled={disabled||state==='opening'||state==='transcribing'} onClick={()=>void record()}>{t(state==='recording'?'Остановить запись':'Ввести голосом')}</button>
  {state!=='idle'&&<button type="button" onClick={cancel}>{t('Отмена')}</button>}
  {clip&&<div><audio controls src={'data:audio/wav;base64,'+clip}/><p>{t('Короткая запись до 20 секунд. Расшифровка — отдельный платный запрос после согласия; текст появится в вопросе для проверки.')}</p><button type="button" disabled={disabled||state!=='idle'} onClick={()=>void transcribe()}>{t('Расшифровать и добавить в вопрос')}</button><button type="button" disabled={state!=='idle'} onClick={()=>setClip(undefined)}>{t('Удалить запись')}</button></div>}
  <p role="status" aria-live="polite">{state==='recording'?t('Идёт запись…'):state==='transcribing'?t('Расшифровываем…'):error?t(error):''}</p>
 </section>;
}
