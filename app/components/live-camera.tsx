'use client';
import styles from './live-camera.module.css';
import {useEffect,useRef,useState} from 'react';import {useSearchParams,useRouter} from 'next/navigation';import Link from 'next/link';
import {CAMERA_CLIENT_REVISION,phoneInvitation} from '@/lib/live-camera/client-version';
import {readCameraTray,saveCameraFrame,removeCameraFrame,cameraItems,cameraItemFile,prepareCameraModule,saveCameraItemsToCase,createCameraCase,type CameraItem,type CameraModule} from '@/lib/live-camera/tray';
import {cameraFileMetadata} from '@/lib/live-camera/file-metadata';
import {readLiveStatus} from '@/lib/live-camera/last-status';
import {bindReceiverLifecycle} from '@/lib/live-camera/receiver-lifecycle';
import {claimPhoneSource} from '@/lib/live-camera/phone-source';
import {HttpsFramePeer} from '@/lib/live-camera/https-peer';
import type {CameraPeer,CameraTransport} from '@/lib/live-camera/transport';
import {LivePeer,liveRequest,type LiveState} from '@/lib/live-camera/peer';import {observeVideo,captureVideo,syntheticTarget,type CapturedFrame} from '@/lib/live-camera/capture';import {LIVE_LANGS,liveCopy,type LiveCopyKey} from '@/lib/live-camera/copy';
import {newCase,persistCase,type ClinicalCase} from '@/lib/casebook';import {readVaultCaseById} from '@/lib/local-vault';import {onCaseLifecycle} from '@/lib/case-session';
const labels=['EN','RU','ES','FR','AR','HI','PT','ID','TR','ZH'];
function useLanguage(){const[language,setLanguage]=useState('en');useEffect(()=>{const saved=localStorage.getItem('lc1a-language');if(saved&&LIVE_LANGS.includes(saved as typeof LIVE_LANGS[number]))setLanguage(saved);},[]);return {language,setLanguage:(value:string)=>{setLanguage(value);localStorage.setItem('lc1a-language',value);},c:liveCopy(language)};}
function Language({value,onChange}:{value:string;onChange:(value:string)=>void}){return <label>Language <select aria-label="Language" value={value} onChange={e=>onChange(e.target.value)}>{LIVE_LANGS.map((code,i)=><option key={code} value={code}>{labels[i]}</option>)}</select></label>;}
function useVideo(stream:MediaStream|null,peer:CameraPeer|undefined,onError:()=>void){const video=useRef<HTMLVideoElement>(null);useEffect(()=>{if(!stream||!peer||!video.current)return;try{return observeVideo(video.current,stream,peer);}catch{onError();}},[stream,peer]);return video;}
function useStopOnLeave(peer:React.MutableRefObject<CameraPeer|undefined>,invalidate:()=>void){useEffect(()=>bindReceiverLifecycle(window,()=>{invalidate();peer.current?.stop(true,'page_left');}),[]);}
const box={maxWidth:900,margin:'auto',padding:24} as const;const actions={display:'flex',gap:12,flexWrap:'wrap'} as const;const panel={background:'#eef5f1',padding:16,borderRadius:12,marginBlock:16} as const;
function LocalVideoProbe({c,disabled}:{c:(key:LiveCopyKey)=>string;disabled:boolean}){
 const video=useRef<HTMLVideoElement>(null),stop=useRef<()=>void>(),generation=useRef(0),running=useRef(false);
 const[result,setResult]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{generation.current++;stop.current?.();},[]);
 useEffect(()=>{if(disabled){generation.current++;stop.current?.();running.current=false;setBusy(false);}},[disabled]);
 async function run(){
  if(!video.current||running.current||disabled)return;
  running.current=true;stop.current?.();const version=++generation.current;setBusy(true);setResult('');let source:MediaStream|undefined;
  try{
   const {startLoopbackProbe}=await import('@/lib/live-camera/loopback-probe');if(version!==generation.current)return;
   source=syntheticTarget();const probe=startLoopbackProbe(video.current,source);stop.current=probe.stop;
   const value=await probe.done;if(version===generation.current)setResult(JSON.stringify(value,null,2));
  }catch{source?.getTracks().forEach(track=>track.stop());if(version===generation.current)setResult(c('error'));}
  finally{if(version===generation.current){running.current=false;setBusy(false);}}
 }
 return <details><summary>{c('directTest')}</summary><p>{c('prototype')}</p><button disabled={busy||disabled} onClick={()=>void run()}>{c('directTest')}</button><button disabled={!busy} onClick={()=>stop.current?.()}>{c('stop')}</button><video ref={video} autoPlay muted playsInline style={{width:'100%',maxWidth:640}}/><pre>{result}</pre></details>;
}
export function LiveCameraDoctor(){
 const transport:CameraTransport=process.env.NEXT_PUBLIC_LC_LOCAL_FRAMES==='1'?'https-frames':'webrtc';
 const query=useSearchParams(),router=useRouter(),caseId=query.get('case')??'',{language,setLanguage,c}=useLanguage();
 const[diagnostics,setDiagnostics]=useState(''),[paired,setPaired]=useState(false);
 const[clinicalCase,setCase]=useState<ClinicalCase|null>(null),[state,setState]=useState<LiveState|'ready'>('ready'),[stream,setStream]=useState<MediaStream|null>(null),[consent,setConsent]=useState(false),[qr,setQr]=useState(''),[link,setLink]=useState(''),[frame,setFrame]=useState<CapturedFrame|null>(null),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[source,setSource]=useState<CapturedFrame['source']>('phone-camera');
 const[scopeId,setScopeId]=useState(''),[tray,setTray]=useState<CameraItem[]>([]),[selectedFrames,setSelectedFrames]=useState<string[]>([]),[destination,setDestination]=useState<CameraModule>('images'),[trayNotice,setTrayNotice]=useState<LiveCopyKey|''>(''),[trayBusy,setTrayBusy]=useState(false),[receiverToken,setReceiverToken]=useState('');
 const delivery=useRef<{id:string;timer:ReturnType<typeof setTimeout>}>();
 const captureScope=clinicalCase?.id??scopeId;
 useEffect(()=>{setScopeId(crypto.randomUUID());const locale=new URLSearchParams(location.search).get('locale');if(locale&&LIVE_LANGS.includes(locale as typeof LIVE_LANGS[number]))setLanguage(locale);const token=new URLSearchParams(location.hash.slice(1)).get('receiver');if(token&&/^[a-f0-9-]{36}$/i.test(token)&&window.opener)setReceiverToken(token);const refresh=()=>void readCameraTray().then(items=>{setTray(items);setSelectedFrames(ids=>ids.filter(id=>items.some(item=>item.id===id)));}).catch(()=>setTrayNotice('trayError'));refresh();window.addEventListener('focus',refresh);return()=>{window.removeEventListener('focus',refresh);if(delivery.current)clearTimeout(delivery.current.timer);};},[]);
 useEffect(()=>{const receive=(event:MessageEvent)=>{const pending=delivery.current;if(!pending)return;if(event.origin!==location.origin||event.source!==window.opener||event.data?.type!=='consilium.camera.ack'||event.data.token!==receiverToken||event.data.id!==pending.id)return;clearTimeout(pending.timer);delivery.current=undefined;setTrayBusy(false);setTrayNotice(event.data.ok?'delivered':'trayError');};window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[receiverToken]);
 const peer=useRef<CameraPeer>(),generation=useRef(0),action=useRef(false);const video=useVideo(stream,peer.current,()=>{setError(true);peer.current?.stop();});
 useStopOnLeave(peer,()=>{generation.current++;setState('stopped');setFrame(null);setQr('');setLink('');setConsent(false);});
 useEffect(()=>{let current=true;generation.current++;peer.current?.stop();setFrame(null);setSaved(false);setCase(null);setState('ready');setConsent(false);setQr('');setLink('');if(caseId)void readVaultCaseById(caseId).then(value=>{if(current&&value?.title.startsWith('SYNTHETIC')&&value.status==='active'&&!value.deletedAt)setCase(value);}).catch(()=>setError(true));const unsubscribe=onCaseLifecycle(value=>{if(value.id===caseId&&(value.status==='closed'||value.deletedAt)){generation.current++;peer.current?.stop(true,'case_changed');setFrame(null);setCase(null);}});return()=>{current=false;generation.current++;peer.current?.stop(true,'case_changed');unsubscribe();};},[caseId]);
 async function create(){if(action.current)return;action.current=true;try{const value=newCase();value.title='SYNTHETIC · Camera nearby · '+new Date().toISOString().slice(0,10);value.context='SYNTHETIC SOFTWARE TEST ONLY. No patient data or diagnostic image.';await persistCase(value);router.replace('/live-camera?case='+value.id);}catch{setError(true);}finally{action.current=false;}}
 async function connect(){if((caseId?!clinicalCase:!scopeId)||action.current)return;action.current=true;setBusy(true);setError(false);setDiagnostics('');setPaired(false);setFrame(null);setSaved(false);peer.current?.stop();const version=++generation.current;try{
  const auth=await liveRequest('owner',{}),room=await liveRequest('rooms',{caseId:captureScope,transport});if(version!==generation.current)return;
  const Peer=room.transport==='https-frames'?HttpsFramePeer:LivePeer;
  const next=new Peer({role:'owner',id:room.id,onStream:setStream,onState:value=>{if(version===generation.current){setState(value);if(value==='live')setPaired(true);if(value==='stopped'){setDiagnostics('');setQr('');setLink('');setFrame(null);}}},onConsent:allowed=>{if(version===generation.current){setConsent(allowed);if(!allowed)setFrame(null);}},onSource:setSource});peer.current=next;
  const invitation=phoneInvitation(auth.phoneOrigin,room.invite,language,room.transport);const image=await (await import('qrcode')).toDataURL(invitation,{width:224,margin:1});if(version===generation.current){setLink(invitation);setQr(image);}
 }catch{if(version===generation.current){setError(true);setState('stopped');}}finally{action.current=false;setBusy(false);}}
 function stop(){setDiagnostics('');generation.current++;peer.current?.stop();peer.current=undefined;setStream(null);setState('stopped');setQr('');setLink('');setFrame(null);setConsent(false);}
 async function snapshot(){const p=peer.current;if(!p||!video.current||!consent||action.current)return;action.current=true;setBusy(true);setError(false);const version=generation.current;try{const candidate=captureVideo(video.current,p,'',captureScope,source);const ticket=await liveRequest('owner/capture',{id:p.id,caseId:captureScope,frameSequence:candidate.frameSequence});if(version!==generation.current||candidate.frameSequence!==ticket.frameSequence)throw Error('stale');setFrame({...candidate,id:ticket.captureId});setSaved(false);}catch{setError(true);}finally{action.current=false;setBusy(false);}}
 async function use(){const p=peer.current;if(!frame||!p||!consent||saved||action.current)return;action.current=true;setBusy(true);setTrayNotice('');const version=generation.current;try{await liveRequest('owner/commit',{id:p.id,caseId:captureScope,captureId:frame.id,frameSequence:frame.frameSequence});if(version!==generation.current)throw Error('wrong_context');const items=await saveCameraFrame(frame);if(version===generation.current){setTray(items);setSelectedFrames([frame.id]);setSaved(true);setTrayNotice('traySaved');}}catch(error){setTrayNotice(error instanceof Error&&error.message==='camera_tray_full'?'trayFull':'trayError');}finally{action.current=false;setBusy(false);}}
 async function openDestination(){if(trayBusy||!selectedFrames.length)return;const tab=window.open('about:blank','_blank');setTrayBusy(true);setTrayNotice('');try{const href=await prepareCameraModule(selectedFrames,destination);if(tab)tab.location.replace(href);else window.location.assign(href);}catch{tab?.close();setTrayNotice('trayError');}finally{setTrayBusy(false);}}
 async function addToCase(){if(trayBusy||!clinicalCase||!selectedFrames.length)return;setTrayBusy(true);try{await saveCameraItemsToCase(clinicalCase.id,selectedFrames);setTrayNotice('caseAdded');}catch{setTrayNotice('trayError');}finally{setTrayBusy(false);}}
 async function newCaseFromSelection(){if(trayBusy||!selectedFrames.length)return;const tab=window.open('about:blank','_blank');setTrayBusy(true);try{const value=await createCameraCase(selectedFrames);const href='/workspace?case='+value.id+'#case-discussion';if(tab)tab.location.replace(href);else window.location.assign(href);}catch{tab?.close();setTrayNotice('trayError');}finally{setTrayBusy(false);}}
 async function returnSelected(){if(!receiverToken||!window.opener||trayBusy||!selectedFrames.length)return;setTrayBusy(true);setTrayNotice('');try{const items=await cameraItems(selectedFrames),rows=await Promise.all(items.map(async item=>{const file=await cameraItemFile(item);return {id:item.id,file,metadata:cameraFileMetadata(file)};})),id=crypto.randomUUID();delivery.current={id,timer:setTimeout(()=>{delivery.current=undefined;setTrayBusy(false);setTrayNotice('trayError');},15000)};window.opener.postMessage({type:'consilium.camera.frames',token:receiverToken,id,rows},location.origin);}catch{setTrayBusy(false);setTrayNotice('trayError');}}
 async function remove(id:string){try{setTray(await removeCameraFrame(id));setSelectedFrames(ids=>ids.filter(value=>value!==id));}catch{setTrayNotice('trayError');}}
 return <main className={styles.root} dir={language==='ar'?'rtl':'ltr'}>
  <header className={styles.header}><h1>{c('title')}</h1><Language value={language} onChange={setLanguage}/><Link href="/live-camera/help">{c('help')}</Link></header>
  <p className={styles.notice}>{c('prototype')}{transport==='https-frames'&&<> · {c('httpsMode')}</>}</p>
  {caseId&&!clinicalCase?<section className={styles.caseBar}><p>{c('onlySynthetic')}</p><button onClick={()=>void create()}>{c('create')}</button></section>:<>
   <div className={styles.caseBar}><strong>{clinicalCase?.title??c('standalone')}</strong>{clinicalCase&&<Link target='_blank' rel='noreferrer' href={'/workspace?case='+caseId+'#case-discussion'}>{c('back')}</Link>}</div>
   <section className={styles.workspace} data-pairing={Boolean(qr&&!paired)} aria-label={c('title')}>
    {qr&&!paired&&<aside className={styles.pairing}><img src={qr} width={192} height={192} alt={c('qr')}/><p>{c('invite')}</p><a href={link} target={process.env.NEXT_PUBLIC_LC_SYNTHETIC_TARGET==='1'?'lc1a-phone':'_blank'} rel='noreferrer'>{c('qr')}</a><button onClick={()=>void navigator.clipboard.writeText(link).catch(()=>setError(true))}>{c('link')}</button></aside>}
    <div className={styles.preview}>
     <div className={styles.media} hidden={!stream&&!frame}>
      <video ref={video} autoPlay muted playsInline hidden={!stream} aria-label={c('title')}/>
      {frame&&<img className={styles.still} src={frame.image} alt={c('frame')}/>}
     </div>
     <div className={styles.controls}>
      <p role="status">{c(state)}</p>
      <div className={styles.actions}>
       {!stream&&<button disabled={busy||state==='connecting'||!captureScope} onClick={()=>void connect()}>{c('connect')}</button>}
       <button disabled={busy||state!=='live'||!consent} onClick={()=>void snapshot()}>{c('snapshot')}</button>
       <button className={styles.primary} disabled={busy||!frame||saved||!consent} onClick={()=>void use()}>{c('saveFrame')}</button>
       {frame&&!saved&&<button disabled={busy} onClick={()=>setFrame(null)}>{c('retake')}</button>}
       <button className={styles.stop} disabled={state==='ready'||state==='stopped'} onClick={()=>stop()}>{c('stop')}</button>
      </div>
      {saved?<p role="status">{c('traySaved')}</p>:frame?<p>{c('frame')} · {frame.width} × {frame.height} px · {frame.capturedAt}</p>:stream&&!consent?<p>{c('captureBlocked')}</p>:stream?<p>{c('motion')}</p>:null}
     </div>
    </div>
   </section>
   {frame&&<p className={styles.notice}>{c('quality')}</p>}
   {clinicalCase&&<p className={styles.notice}><Link target='_blank' rel='noreferrer' href={'/workspace?case='+caseId}>{c('fallback')}</Link></p>}
  </>}
  <section className={styles.tray} aria-label={c('tray')}>
   <h2>{c('tray')} · {tray.length}</h2><p className={styles.notice}>{c('noAutoAnalysis')}</p>
   {!tray.length?<p>{c('trayEmpty')}</p>:<>
    <div className={styles.trayItems}>{tray.map(item=><article key={item.id}><label><input type="checkbox" aria-label={c('chooseFrame')+' '+item.id.slice(0,8)} checked={selectedFrames.includes(item.id)} onChange={event=>setSelectedFrames(ids=>event.target.checked?[...ids,item.id]:ids.filter(id=>id!==item.id))}/><img src={item.image} alt={c('frame')}/><span>{item.width} × {item.height} · {new Date(item.capturedAt).toLocaleTimeString()}</span></label><div><a href={item.image} download={'live-frame-'+item.id+'.png'}>{c('download')}</a><button type="button" disabled={trayBusy} onClick={()=>void remove(item.id)}>{c('remove')}</button></div></article>)}</div>
    <div className={styles.actions}><label>{c('destination')} <select value={destination} disabled={trayBusy} onChange={event=>setDestination(event.target.value as CameraModule)}><option value="ecg">ECG</option><option value="images">{c('images')}</option><option value="ultrasound">{c('ultrasound')}</option><option value="sonopus">SonOpus</option><option value="radiology">Opus Radiology</option></select></label><button disabled={trayBusy||!selectedFrames.length} onClick={()=>void openDestination()}>{c('openTool')}</button></div>
    <div className={styles.actions}>{receiverToken&&<button className={styles.primary} disabled={trayBusy||!selectedFrames.length} onClick={()=>void returnSelected()}>{c('returnFrames')}</button>}{clinicalCase?<button disabled={trayBusy||!selectedFrames.length} onClick={()=>void addToCase()}>{c('use')}</button>:<button disabled={trayBusy||!selectedFrames.length} onClick={()=>void newCaseFromSelection()}>{c('create')}</button>}</div>
   </>}
   {trayNotice&&<p role="status">{c(trayNotice)}</p>}
  </section>
  {process.env.NEXT_PUBLIC_LC_SYNTHETIC_TARGET==='1'&&<details open style={panel}><summary>{c('test')}</summary><iframe name='lc1a-phone' title={c('test')} style={{width:'100%',height:620,border:0}}/></details>}
  {process.env.NEXT_PUBLIC_CONSILIUM_LC1A==='1'&&<details className={styles.technical}><summary>{transport==='https-frames'?'HTTPS':'WebRTC'} · {c('help')}</summary><p>{c('local')}</p><button onClick={()=>void (peer.current?.diagnostics()??Promise.resolve(readLiveStatus('owner'))).then(value=>setDiagnostics(value?JSON.stringify(value,null,2):c('ready')))}>{transport==='https-frames'?'HTTPS':'WebRTC'} · {c('help')}</button><pre>{diagnostics}</pre></details>}
  {process.env.NEXT_PUBLIC_LC_SYNTHETIC_TARGET==='1'&&<LocalVideoProbe c={c} disabled={state!=='ready'&&state!=='stopped'}/>}{error&&<p role="alert">{c('error')}</p>}
 </main>;
}
export function LiveCameraPhone(){
 const{language,setLanguage,c}=useLanguage();const[transport,setTransport]=useState<CameraTransport>('webrtc');const[stream,setStream]=useState<MediaStream|null>(null),[state,setState]=useState<LiveState|'ready'>('ready'),[hasInvite,setHasInvite]=useState(false),[captureConsent,setCaptureConsent]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[secure,setSecure]=useState(false),[diagnostics,setDiagnostics]=useState('');
 const pendingHeartbeat=useRef<ReturnType<typeof setInterval>>(),starting=useRef(false),invite=useRef(''),peer=useRef<CameraPeer>(),generation=useRef(0),pendingStream=useRef<MediaStream>(),phoneCredentials=useRef<{id:string;phoneToken:string}>();const video=useVideo(stream,peer.current,()=>{setError(true);peer.current?.stop();});
 useEffect(()=>{
  const acceptInvitation=()=>{
   const params=new URLSearchParams(location.hash.slice(1)),next=params.get('invite'),lang=params.get('locale');
   if(next){stop();setTransport(params.get('transport')==='https-frames'?'https-frames':'webrtc');invite.current=next;setHasInvite(true);setCaptureConsent(false);setError(false);setState('ready');setBusy(starting.current);}
   if(lang&&LIVE_LANGS.includes(lang as typeof LIVE_LANGS[number]))setLanguage(lang);
   history.replaceState(null,'',location.pathname+location.search);
  };
  acceptInvitation();window.addEventListener('hashchange',acceptInvitation);
  setSecure(window.isSecureContext&&Boolean(navigator.mediaDevices?.getUserMedia));
  return()=>{window.removeEventListener('hashchange',acceptInvitation);generation.current++;if(pendingHeartbeat.current)clearInterval(pendingHeartbeat.current);pendingStream.current?.getTracks().forEach(track=>track.stop());peer.current?.stop(true,'page_left');};
 },[]);
 function stop(reason:'manual'|'background'|'page_left'='manual'){setDiagnostics('');generation.current++;if(pendingHeartbeat.current)clearInterval(pendingHeartbeat.current);pendingHeartbeat.current=undefined;pendingStream.current?.getTracks().forEach(track=>track.stop());pendingStream.current=undefined;peer.current?.stop(true,reason);peer.current=undefined;const credential=phoneCredentials.current;if(credential)void liveRequest('phone/stop',{id:credential.id,reason},credential.phoneToken).catch(()=>{});phoneCredentials.current=undefined;setStream(null);setState('stopped');setBusy(false);}
 useEffect(()=>{const hidden=()=>{if(document.hidden)stop('background');};const leaving=()=>stop('page_left');window.addEventListener('pagehide',leaving);document.addEventListener('visibilitychange',hidden);return()=>{window.removeEventListener('pagehide',leaving);document.removeEventListener('visibilitychange',hidden);};},[]);
 async function start(synthetic=false){
  if(starting.current||!invite.current)return;
  starting.current=true;setBusy(true);setError(false);setDiagnostics('');setState('connecting');
  const version=++generation.current;let heartbeat:ReturnType<typeof setInterval>|undefined;
  try{
   const source=await claimPhoneSource({
    claim:()=>liveRequest('phone/claim',{invite:invite.current,streamConsent:true,captureConsent,synthetic,transport,clientRevision:CAMERA_CLIENT_REVISION}),
    acquire:()=>synthetic?Promise.resolve(syntheticTarget()):navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:15,max:24}}}),
    current:()=>version===generation.current,
    claimed:claimed=>{invite.current='';setHasInvite(false);phoneCredentials.current=claimed;heartbeat=setInterval(()=>{if(!peer.current&&version===generation.current)void liveRequest('phone/poll?id='+claimed.id,undefined,claimed.phoneToken).catch(()=>stop());},700);pendingHeartbeat.current=heartbeat;},
    release:credential=>liveRequest('phone/stop',{id:credential.id},credential.phoneToken).catch(()=>{}),
   });
   if(!source)return;
   pendingStream.current=source.stream;
   const Peer=source.credential.transport==='https-frames'?HttpsFramePeer:LivePeer;
   const next=new Peer({role:'phone',id:source.credential.id,token:source.credential.phoneToken,stream:source.stream,onStream:setStream,onState:value=>{if(version===generation.current)setState(value);},onConsent:setCaptureConsent});
   peer.current=next;source.stream.getVideoTracks()[0]?.addEventListener('ended',()=>next.stop(true,'camera_ended'),{once:true});
  }catch{if(version===generation.current){stop();setError(true);}}
  finally{if(heartbeat)clearInterval(heartbeat);if(pendingHeartbeat.current===heartbeat)pendingHeartbeat.current=undefined;starting.current=false;setBusy(false);}
 }
 return <main style={box} dir={language==='ar'?'rtl':'ltr'}><Language value={language} onChange={setLanguage}/><h1>{c('title')}</h1><p>{c('prototype')}</p><p>{c('local')}</p>{transport==='https-frames'&&<p role='note'>{c('httpsMode')}</p>}<p role="status">{c(state)}</p>{!stream&&state!=='stopped'&&<p>{hasInvite?c('startNotice'):c('needInvite')}</p>}<p><label><input type="checkbox" checked={captureConsent} disabled={busy||state==='stopped'} onChange={e=>{setCaptureConsent(e.target.checked);if(peer.current)void peer.current.consent(e.target.checked).catch(()=>stop());}}/>{c('captureConsent')}</label></p><div style={actions}>{!stream&&state!=='stopped'&&<button disabled={!secure||busy||!hasInvite} onClick={()=>void start()}>{c('start')}</button>}<button style={{minHeight:48,minWidth:110,fontWeight:700}} disabled={state==='ready'||state==='stopped'} onClick={()=>stop()}>{c('stop')}</button></div>{!secure&&<p>{c('secure')}</p>}
 <video ref={video} autoPlay muted playsInline hidden={!stream} style={{width:'100%',maxHeight:500,background:'#10251f'}} aria-label={c('title')}/>{stream&&<><p>{state==='live'?c('connectedNotice'):c('localPreview')}</p><p>{c('motion')}</p></>}{error&&<p role="alert">{c('denied')} {c('error')}</p>}
 {process.env.NEXT_PUBLIC_CONSILIUM_LC1A==='1'&&<details><summary>{transport==='https-frames'?'HTTPS':'WebRTC'} · {c('help')}</summary><button onClick={()=>void (peer.current?.diagnostics()??Promise.resolve(readLiveStatus('phone'))).then(value=>setDiagnostics(value?JSON.stringify(value,null,2):c('ready')))}>{transport==='https-frames'?'HTTPS':'WebRTC'} · {c('help')}</button><pre>{diagnostics}</pre></details>}
 {process.env.NEXT_PUBLIC_LC_SYNTHETIC_TARGET==='1'&&!stream&&state!=='stopped'&&<details><summary>{c('test')}</summary><button disabled={busy||!hasInvite} onClick={()=>void start(true)}>{c('test')}</button></details>}</main>;
}
export function LiveCameraHelp(){const{language,setLanguage,c}=useLanguage();return <main style={box} dir={language==='ar'?'rtl':'ltr'}><Language value={language} onChange={setLanguage}/><h1>{c('title')} · {c('help')}</h1><p>{c('prototype')}</p><p>{c('helpText')}</p><p>{c('secure')}</p><p>{c('motion')}</p><p>{c('quality')}</p><Link href="/live-camera">{c('title')}</Link></main>;}
