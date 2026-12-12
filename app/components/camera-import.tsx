'use client';
import {useEffect,useRef,useState} from 'react';
import {liveCopy,liveEnabled} from '@/lib/live-camera/copy';
import {cameraDelivery,deliveryFile} from '@/lib/live-camera/delivery';
export function CameraImport({onFile,locale='en',disabled=false,caseId=''}:{onFile:(file:File)=>Promise<void>;locale?:string;disabled?:boolean;caseId?:string}){
 const c=liveCopy(locale),child=useRef<Window|null>(null),token=useRef(''),busy=useRef(false),accepted=useRef(new Set<string>()),receiver=useRef(onFile),blocked=useRef(disabled);receiver.current=onFile;blocked.current=disabled;
 const [notice,setNotice]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{const receive=async(event:MessageEvent)=>{
  const message=cameraDelivery(event,child.current,token.current,location.origin);if(!message||busy.current||blocked.current)return;busy.current=true;
  try{for(const row of message.rows){if(accepted.current.has(row.id))continue;await receiver.current(await deliveryFile(row));accepted.current.add(row.id);}setNotice(true);setError(false);child.current?.postMessage({type:'consilium.camera.ack',token:token.current,id:message.id,ok:true},location.origin);}
  catch{setError(true);child.current?.postMessage({type:'consilium.camera.ack',token:token.current,id:message.id,ok:false},location.origin);}finally{busy.current=false;}
 };window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[]);
 if(!liveEnabled())return null;
 function open(){if(child.current&&!child.current.closed){child.current.focus();return;}token.current=crypto.randomUUID();const page=new URL('/live-camera',location.origin);page.searchParams.set('locale',locale);if(caseId)page.searchParams.set('case',caseId);page.hash=new URLSearchParams({receiver:token.current}).toString();child.current=window.open(page.href,'camera-'+token.current);if(!child.current)setError(true);}
 return <span style={{display:'inline-flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><button type="button" disabled={disabled} onClick={open}>{c('title')}</button>{notice&&<span role="status">{c('delivered')}</span>}{error&&<span role="alert">{c('trayError')}</span>}</span>;
}
