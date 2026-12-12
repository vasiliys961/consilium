'use client';
import {useEffect,useRef,useState} from 'react';
import {downsample} from '@/packages/translator/wav';
import {useWorkspaceLanguage} from './workspace-language';
export function LocalWhisperInput({disabled,onBeforeStart,onText,onBusy,hint}:{hint?:string;disabled:boolean;onBeforeStart:()=>void|((text:string)=>void);onText:(text:string)=>void;onBusy:(busy:boolean)=>void}){
 const {t,language}=useWorkspaceLanguage();const [supported,setSupported]=useState(false),[phase,setPhase]=useState('idle'),[error,setError]=useState(false);
 const worker=useRef<Worker>(),recorder=useRef<MediaRecorder>(),stream=useRef<MediaStream>(),timer=useRef<ReturnType<typeof setTimeout>>(),alive=useRef(true),callbacks=useRef({onText,onBusy});callbacks.current={onText,onBusy};
 useEffect(()=>{alive.current=true;setSupported(Boolean(window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof window.Worker!=='undefined'&&typeof window.AudioContext!=='undefined'&&typeof window.MediaRecorder!=='undefined'));return()=>{alive.current=false;clearTimeout(timer.current);if(recorder.current){recorder.current.onstop=null;if(recorder.current.state==='recording')recorder.current.stop();}stream.current?.getTracks().forEach(t=>t.stop());worker.current?.terminate();callbacks.current.onBusy(false);};},[]);
 function finish(){if(recorder.current?.state==='recording')recorder.current.stop();clearTimeout(timer.current);}
 async function start(){
  if(!supported||disabled||phase!=='idle')return;let deliver:(text:string)=>void;try{deliver=onBeforeStart()??callbacks.current.onText;}catch{setError(true);return;}setError(false);setPhase('permission');onBusy(true);
  try{
   const next=await navigator.mediaDevices.getUserMedia({audio:true,video:false});if(!alive.current){next.getTracks().forEach(t=>t.stop());return;}stream.current=next;
   const recording=new MediaRecorder(next),chunks:BlobPart[]=[];recorder.current=recording;
   recording.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   recording.onstop=async()=>{
    next.getTracks().forEach(t=>t.stop());stream.current=undefined;recorder.current=undefined;if(!alive.current)return;
    setPhase('loading');let context:AudioContext|undefined;
    try{
     context=new AudioContext();const decoded=await context.decodeAudioData(await new Blob(chunks,{type:recording.mimeType}).arrayBuffer());
     const mono=new Float32Array(decoded.length);for(let c=0;c<decoded.numberOfChannels;c++){const values=decoded.getChannelData(c);for(let i=0;i<mono.length;i++)mono[i]+=values[i]/decoded.numberOfChannels;}
     const samples=downsample(mono,decoded.sampleRate,16000);await context.close();context=undefined;
     if(!alive.current)return;
     worker.current??=new Worker(new URL('../workers/local-whisper.worker.ts',import.meta.url),{type:'module'});
     worker.current.onmessage=({data})=>{if(!alive.current)return;if(data.type==='loading'||data.type==='transcribing')setPhase(data.type);else{if(data.type==='result'&&typeof data.text==='string'&&data.text.trim()){try{deliver(data.text);}catch{setError(true);}}else setError(true);setPhase('idle');callbacks.current.onBusy(false);}};
     worker.current.onerror=()=>{if(alive.current){setError(true);setPhase('idle');callbacks.current.onBusy(false);}worker.current?.terminate();worker.current=undefined;};
     worker.current.postMessage({samples,language},[samples.buffer]);
    }catch{if(alive.current){setError(true);setPhase('idle');callbacks.current.onBusy(false);}}finally{await context?.close();}
   };
   recording.start();setPhase('recording');timer.current=setTimeout(finish,60000);
  }catch{stream.current?.getTracks().forEach(t=>t.stop());setError(true);setPhase('idle');onBusy(false);}
 }
 return <section aria-label={t('Локальная диктовка Whisper')}><p>{hint??t('Whisper работает на этом устройстве. Аудио не отправляется в облако. После остановки текст добавится в вопрос; отправка ответа отдельна.')}</p>{supported?<button type="button" disabled={phase==='idle'?disabled:phase!=='recording'} onClick={()=>phase==='recording'?finish():void start()}>{t(phase==='recording'?'Остановить диктовку':phase==='loading'?'Загружаем локальную модель…':phase==='transcribing'?'Распознаём на устройстве…':phase==='permission'?'Ожидаем разрешение микрофона…':'Диктовать локально')}</button>:<p>{t('Локальная диктовка недоступна в этом браузере. Используйте ручной ввод.')}</p>}{phase==='recording'&&<p role="status">● {t('Идёт запись · до 60 секунд')}</p>}{error&&<p role="alert">{t('Локальная диктовка не выполнена. Проверьте разрешение и локальную модель или введите текст вручную. Облачного повтора нет.')}</p>}</section>;
}
