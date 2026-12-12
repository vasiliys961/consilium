import {frameStatus,type FrameStatus} from './frame-status.ts';
import {FrameLiveness} from './frame-liveness.ts';
import {FrameFreshness} from './freshness.ts';
import {FRAME_MAX_BYTES,FRAME_MAX_WIDTH,FRAME_MAX_HEIGHT,FRAME_TTL_MS} from './frame-limits.ts';
import {liveRequest,LiveRequestError,type LiveState} from './peer.ts';
import {rememberLiveStatus} from './last-status.ts';
import type {EndReason} from './end-reason.ts';
import type {CameraPeer} from './transport.ts';
export type HttpsPeerOptions={role:'owner'|'phone';id:string;token?:string;stream?:MediaStream;onStream:(stream:MediaStream|null)=>void;onState:(state:LiveState)=>void;onConsent:(allowed:boolean)=>void;onSource?:(source:'phone-camera'|'synthetic-target')=>void};
/** Explicit local experiment. Images travel only to the paired computer's existing HTTPS process. */
export class HttpsFramePeer implements CameraPeer{
 readonly transport='https-frames' as const;id:string;
 private options:HttpsPeerOptions;private abort=new AbortController();private stopped=false;
 private freshness=new FrameFreshness();private video?:HTMLVideoElement;private canvas?:HTMLCanvasElement;private output?:MediaStream;
 private timer:ReturnType<typeof setInterval>;private statusTimer:ReturnType<typeof setInterval>;private watchdog:ReturnType<typeof setInterval>;
 private counters:FrameStatus={videoFrames:0,encoded:0,oversized:0,encodeSlow:0,emptyBlob:0,uploadAttempts:0,uploaded:0,errors:0,error:'none'};private phoneStatus:FrameStatus={};private serverSequence=0;
 private working=false;private polling=false;private seq=0;private since=0;private sent=0;private received=0;
 private activity:FrameLiveness;private expires=0;private sourceFresh=false;private receiverReady=false;private endedBy='';
 constructor(options:HttpsPeerOptions){
  this.options=options;this.id=options.id;this.activity=new FrameLiveness(options.role);
  if(options.role==='owner'){
   this.canvas=document.createElement('canvas');this.canvas.width=2;this.canvas.height=2;this.output=this.canvas.captureStream(10);options.onStream(this.output);
  }else options.onStream(options.stream??null);
  options.onState('connecting');
  this.timer=setInterval(()=>void this.transfer(),300);this.statusTimer=setInterval(()=>void this.poll(),500);
  this.watchdog=setInterval(()=>{
   if(this.stopped)return;
   if(this.activity.expired()){this.stop(true,'signaling_timeout');return;}
   const fresh=options.role==='owner'?this.canCapture():this.receiverReady&&this.freshness.fresh(false);
   options.onState(fresh?'live':this.sent||this.received?'lost':'connecting');
  },250);
  void this.poll();
 }
 attachVideo(video:HTMLVideoElement){this.video=video;return()=>{if(this.video===video)this.video=undefined;};}
 frame(signature:string){if(!this.stopped){this.freshness.frame(signature);this.counters.videoFrames=(this.counters.videoFrames??0)+1;}}
 canCapture(){return !this.stopped&&this.options.role==='owner'&&this.sourceFresh&&performance.now()<this.expires&&this.freshness.fresh();}
 confirmedFrame(){if(!this.canCapture()||!this.canvas||!this.since)throw Error('frame_not_fresh');return {frameSequence:this.since,width:this.canvas.width,height:this.canvas.height,image:this.canvas.toDataURL('image/png')};}
 private credentials():Record<string,string>{return this.options.token?{authorization:'Bearer '+this.options.token}:{};}
 private async response(res:Response){this.counters.httpStatus=res.status;if(res.ok)return true;const value=await res.json().catch(()=>({}));if([409,429].includes(res.status))return false;throw new LiveRequestError(value.error??'transfer_failed',value.reason);}
 private failure(error:unknown){
  if(this.stopped)return;this.counters.errors=(this.counters.errors??0)+1;this.counters.error=error instanceof TypeError?'network':error instanceof DOMException&&error.name==='AbortError'?'abort':error instanceof LiveRequestError&&['frame_size','invalid_frame'].includes(error.message)?error.message:'other';this.options.onState('lost');
  if(error instanceof LiveRequestError&&['session_ended','owner_required','session_denied'].includes(error.message)){this.endedBy=error.reason??error.message;this.stop(false);}
  else if(error instanceof LiveRequestError&&['frame_type','invalid_frame','frame_size','transport_disabled','transport_mismatch'].includes(error.message))this.stop(true,'signal_error');
 }
 private async poll(){
  if(this.stopped||this.polling)return;this.polling=true;
  try{
   const value=await liveRequest(this.options.role+'/poll?id='+encodeURIComponent(this.id)+(this.options.role==='phone'?'&status='+encodeURIComponent(JSON.stringify(this.sourceStatus())):''),undefined,this.options.token,this.abort.signal);
   if(this.stopped)return;if(value.transport!=='https-frames'){this.stop(true,'signal_error');return;}
   this.activity.poll(value.claimed===true);this.phoneStatus=frameStatus(value.phoneStatus);this.serverSequence=Number(value.frameSequence)||0;this.receiverReady=value.receiverReady===true;this.options.onConsent(value.captureAllowed===true);
   if(value.source==='phone-camera'||value.source==='synthetic-target')this.options.onSource?.(value.source);
  }catch(error){this.failure(error);}finally{this.polling=false;}
 }
 private async transfer(){
  if(this.stopped||this.working)return;this.working=true;
  try{if(this.options.role==='phone')await this.upload();else await this.receive();}
  catch(error){this.failure(error);}finally{this.working=false;}
 }
 private async upload(){
  const video=this.video;this.sourceStatus();if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight)return;
  const started=performance.now(),canvas=document.createElement('canvas'),scale=Math.min(1,FRAME_MAX_WIDTH/video.videoWidth,FRAME_MAX_HEIGHT/video.videoHeight);
  canvas.width=Math.max(1,Math.floor(video.videoWidth*scale));canvas.height=Math.max(1,Math.floor(video.videoHeight*scale));
  const context=canvas.getContext('2d');if(!context)return;context.drawImage(video,0,0,canvas.width,canvas.height);
  const fresh=this.freshness.fresh(false),blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',0.8));
  if(this.stopped)return;if(!blob){this.counters.emptyBlob=(this.counters.emptyBlob??0)+1;return;}this.counters.encoded=(this.counters.encoded??0)+1;if(blob.size>FRAME_MAX_BYTES){this.counters.oversized=(this.counters.oversized??0)+1;return;}if(performance.now()-started>1000){this.counters.encodeSlow=(this.counters.encodeSlow??0)+1;return;}
  this.counters.uploadAttempts=(this.counters.uploadAttempts??0)+1;
  const res=await fetch('/lc-api/phone/frame?id='+encodeURIComponent(this.id)+'&seq='+(++this.seq)+'&fresh='+(fresh?'1':'0'),{method:'POST',headers:{'content-type':'image/jpeg',...this.credentials()},body:blob,signal:this.abort.signal,cache:'no-store'});
  if(await this.response(res)&&!this.stopped){await res.arrayBuffer();this.sent++;this.counters.uploaded=this.sent;this.activity.frame();}
 }
 private async receive(){
  const started=performance.now(),res=await fetch('/lc-api/owner/frame?id='+encodeURIComponent(this.id)+'&since='+this.since,{signal:this.abort.signal,cache:'no-store'});
  if(res.status===204)return;if(!await this.response(res)||this.stopped)return;
  const seq=Number(res.headers.get('x-lc-sequence')),remaining=Number(res.headers.get('x-lc-remaining-ms'));
  if(!Number.isSafeInteger(seq)||seq<=this.since||remaining<=0||remaining>FRAME_TTL_MS)return;
  const expires=started+remaining,blob=await res.blob();
  if(this.stopped||blob.size>FRAME_MAX_BYTES||performance.now()>=expires)return;
  let image:CanvasImageSource,width=0,height=0,release=()=>{};
  if(typeof createImageBitmap==='function'){
   const bitmap=await createImageBitmap(blob);image=bitmap;width=bitmap.width;height=bitmap.height;release=()=>bitmap.close();
  }else{
   const element=new Image(),url=URL.createObjectURL(blob);release=()=>{element.src='';URL.revokeObjectURL(url);};element.src=url;
   try{await element.decode();}catch(error){release();throw error;}image=element;width=element.naturalWidth;height=element.naturalHeight;
  }
  try{
   if(this.stopped||performance.now()>=expires||width<1||height<1||width>FRAME_MAX_WIDTH||height>FRAME_MAX_HEIGHT)return;
   // Decode off-screen; neither preview nor capture can see this frame before ACK.
   await liveRequest('owner/frame-ack',{id:this.id,seq},undefined,this.abort.signal);
   if(this.stopped||performance.now()>=expires)return;
   const canvas=this.canvas!;canvas.width=width;canvas.height=height;const context=canvas.getContext('2d');if(!context)return;
   context.drawImage(image,0,0);
   this.since=seq;this.received++;this.sourceFresh=res.headers.get('x-lc-fresh')==='1';this.expires=expires;this.freshness.remote(seq);this.activity.frame();
  }finally{release();}
 }
 async consent(allowed:boolean){this.options.onConsent(allowed);await liveRequest('phone/consent',{id:this.id,allowed},this.options.token,this.abort.signal);}
 private sourceStatus(){if(this.video){this.counters.readyState=this.video.readyState;this.counters.width=this.video.videoWidth;this.counters.height=this.video.videoHeight;}return frameStatus(this.counters);}
 async diagnostics(){return {activity:this.activity.status(),counters:this.sourceStatus(),phoneStatus:this.phoneStatus,serverSequence:this.serverSequence,transport:this.transport,endReason:this.endedBy,sentFrames:this.sent,decodedFrames:this.received,sourceTracks:(this.options.stream?.getVideoTracks()??[]).map(track=>({state:track.readyState})),sourceFresh:this.sourceFresh,receiverReady:this.receiverReady,captureFresh:this.canCapture(),connection:this.stopped?'closed':'https-active'};}
 stop(notify=true,reason:EndReason='manual'){
  if(this.stopped)return;this.stopped=true;this.endedBy ||= this.options.role+'_'+reason;
  clearInterval(this.timer);clearInterval(this.statusTimer);clearInterval(this.watchdog);this.abort.abort();
  this.options.stream?.getTracks().forEach(track=>track.stop());this.output?.getTracks().forEach(track=>track.stop());
  this.freshness.reset();this.sourceFresh=false;this.receiverReady=false;this.expires=0;this.options.onStream(null);this.options.onState('stopped');
  void this.diagnostics().then(value=>rememberLiveStatus(this.options.role,value));
  if(notify)void fetch('/lc-api/'+this.options.role+'/stop',{method:'POST',headers:{'content-type':'application/json',...this.credentials()},body:JSON.stringify({id:this.id,reason}),keepalive:true}).catch(()=>{});
 }
}
