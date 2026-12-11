import {FrameFreshness} from './freshness.ts';
export type LiveState='connecting'|'live'|'lost'|'stopped';
export async function liveRequest(path:string,body?:unknown,phoneToken?:string,signal?:AbortSignal){const res=await fetch('/lc-api/'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'content-type':'application/json'}),...(phoneToken?{authorization:'Bearer '+phoneToken}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal,cache:'no-store'});const value=await res.json();if(!res.ok)throw Error(value.error??'connection_failed');return value;}
/** Browser-to-browser transport; never sends media to the signaling service. */
export class LivePeer{
 pc:RTCPeerConnection;freshness=new FrameFreshness();private abort=new AbortController();private timer:ReturnType<typeof setInterval>;private watchdog:ReturnType<typeof setInterval>;private pulling=false;private cursor=0;private stopped=false;private offered=false;private queue:RTCIceCandidateInit[]=[];private channel?:RTCDataChannel;private lastPoll=performance.now();private sourceFresh=false;private lastSent=0;private sequence=0;private localCandidates=0;private receivedCandidates=0;private terminalState='';private protocols=new Set<string>();private pairs:unknown[]=[];private addedCandidates=0;private rejectedCandidates=0;private failures:Array<Record<string,unknown>>=[];private lastStats=0;private completeIce=false;
 role:'owner'|'phone';id:string;token?:string;stream?:MediaStream;onStream:(stream:MediaStream|null)=>void;onState:(state:LiveState)=>void;onConsent:(allowed:boolean)=>void;onSource?:(source:'phone-camera'|'synthetic-target')=>void;
 constructor(options:{role:'owner'|'phone';id:string;token?:string;stream?:MediaStream;onStream:(stream:MediaStream|null)=>void;onState:(state:LiveState)=>void;onConsent:(allowed:boolean)=>void;onSource?:(source:'phone-camera'|'synthetic-target')=>void}){
  Object.assign(this,options);this.role=options.role;this.id=options.id;this.token=options.token;this.stream=options.stream;this.onStream=options.onStream;this.onState=options.onState;this.onConsent=options.onConsent;
  this.pc=new RTCPeerConnection({iceServers:[],iceCandidatePoolSize:0});
  this.pc.onicecandidate=event=>{if(event.candidate){this.localCandidates++;this.protocols.add(event.candidate.protocol??'unknown');}if(event.candidate&&!this.completeIce&&!this.stopped&&/ typ host(?: |$)/.test(event.candidate.candidate))void this.send('candidate',event.candidate.toJSON()).catch(()=>this.stop(false));};
  this.pc.ontrack=event=>{if(!this.stopped)this.onStream(event.streams[0]??new MediaStream([event.track]));};
  this.pc.onconnectionstatechange=()=>{if(this.stopped)return;this.terminalState=this.pc.connectionState;if(this.pc.connectionState==='failed'||this.pc.connectionState==='closed')this.stop(false);else if(this.pc.connectionState==='disconnected')this.onState('lost');};
  if(this.role==='owner'){this.pc.addTransceiver('video',{direction:'recvonly'});this.bindChannel(this.pc.createDataChannel('lc1a-source-progress',{ordered:false,maxRetransmits:0}));}
  else{for(const track of this.stream?.getVideoTracks()??[])this.pc.addTrack(track,this.stream!);this.pc.ondatachannel=event=>this.bindChannel(event.channel);this.onStream(this.stream??null);}
  this.onState('connecting');this.timer=setInterval(()=>void this.poll(),500);this.watchdog=setInterval(()=>{if(this.stopped)return;if(performance.now()-this.lastPoll>8000){this.stop(false);return;}if(this.pc.iceConnectionState==='checking'&&performance.now()-this.lastStats>1000){this.lastStats=performance.now();void this.diagnostics();}const fresh=this.freshness.fresh(this.role==='owner')&&(this.role==='phone'||this.sourceFresh);if(this.pc.connectionState==='connected')this.onState(fresh?'live':'lost');},250);void this.poll();
 }
 private bindChannel(channel:RTCDataChannel){this.channel=channel;channel.onmessage=event=>{if(this.stopped||typeof event.data!=='string'||event.data.length>1000)return;try{const data=JSON.parse(event.data);if(data.kind==='progress'){this.sourceFresh=data.fresh===true;this.freshness.remote(data.sequence);}if(data.kind==='consent')this.onConsent(data.allowed===true);}catch{}};}
 frame(signature:string){if(this.stopped)return;this.freshness.frame(signature);if(this.role==='phone'&&performance.now()-this.lastSent>200&&this.channel?.readyState==='open'){this.lastSent=performance.now();this.channel.send(JSON.stringify({kind:'progress',sequence:++this.sequence,fresh:this.freshness.fresh(false)}));}}
 async diagnostics(){const rows:Array<Record<string,unknown>>=[];const pairs:unknown[]=[];try{(await this.pc.getStats()).forEach((item,_key,report)=>{if(item.type==='candidate-pair'){const local=report.get(item.localCandidateId),remote=report.get(item.remoteCandidateId);pairs.push({state:item.state,nominated:item.nominated,localType:local?.candidateType,remoteType:remote?.candidateType,protocol:local?.protocol,requestsSent:item.requestsSent,responsesReceived:item.responsesReceived});}if(['inbound-rtp','outbound-rtp'].includes(item.type))rows.push({type:item.type,kind:item.kind,framesDecoded:item.framesDecoded,framesEncoded:item.framesEncoded,packetsReceived:item.packetsReceived,packetsSent:item.packetsSent});});}catch{}if(pairs.length)this.pairs=pairs;return {addedCandidates:this.addedCandidates,rejectedCandidates:this.rejectedCandidates,failures:this.failures,mode:this.completeIce?'complete':'trickle',protocols:[...this.protocols],pairs:this.pairs,connection:this.pc.connectionState,lastConnection:this.terminalState,ice:this.pc.iceConnectionState,gathering:this.pc.iceGatheringState,signaling:this.pc.signalingState,localCandidates:this.localCandidates,receivedCandidates:this.receivedCandidates,sourceFresh:this.sourceFresh,rows};}
 canCapture(){return !this.stopped&&this.role==='owner'&&this.pc.connectionState==='connected'&&this.sourceFresh&&this.freshness.fresh();}
 private fail(stage:string,error:unknown,candidate?:RTCIceCandidateInit){this.failures.push({stage,name:error instanceof Error?error.name:'Error',...(candidate?{hasMid:candidate.sdpMid!=null,hasIndex:candidate.sdpMLineIndex!=null}:{})});this.failures=this.failures.slice(-8);}
 private async addCandidate(candidate:RTCIceCandidateInit){try{await this.pc.addIceCandidate(candidate);this.addedCandidates++;}catch(error){this.rejectedCandidates++;this.fail('candidate',error,candidate);}}
 private async flushCandidates(){while(this.queue.length&&!this.stopped){const candidate=this.queue[0];await this.addCandidate(candidate);this.queue.shift();}}
 private async description(kind:'offer'|'answer'){const value=kind==='offer'?await this.pc.createOffer():await this.pc.createAnswer();if(this.stopped)return;await this.pc.setLocalDescription(value);if(this.completeIce&&this.pc.iceGatheringState!=='complete')await new Promise<void>((resolve,reject)=>{const timeout=setTimeout(()=>{cleanup();reject(Error('ice_gathering_timeout'));},5000);const changed=()=>{if(this.pc.iceGatheringState==='complete'){cleanup();resolve();}};const aborted=()=>{cleanup();reject(Error('session_ended'));};const cleanup=()=>{clearTimeout(timeout);this.pc.removeEventListener('icegatheringstatechange',changed);this.abort.signal.removeEventListener('abort',aborted);};this.pc.addEventListener('icegatheringstatechange',changed);this.abort.signal.addEventListener('abort',aborted,{once:true});changed();});if(!this.stopped)await this.send(kind,{...this.pc.localDescription?.toJSON(),completeIce:this.completeIce});}
 private send(kind:string,payload:unknown){return liveRequest(this.role+'/signal',{id:this.id,kind,payload},this.token,this.abort.signal);}
 private async poll(){if(this.stopped||this.pulling)return;this.pulling=true;try{
  const data=await liveRequest(this.role+'/poll?id='+encodeURIComponent(this.id)+'&since='+this.cursor,undefined,this.token,this.abort.signal);if(this.stopped)return;this.lastPoll=performance.now();this.onConsent(data.captureAllowed===true);if(data.source==='phone-camera'||data.source==='synthetic-target')this.onSource?.(data.source);
  if(this.role==='owner'&&data.claimed&&!this.offered){this.offered=true;this.completeIce=true;await this.description('offer');}
  for(const message of data.signals??[]){
   if(this.stopped)return;
   try{
    if(message.kind==='offer'){
     this.completeIce=message.payload.completeIce===true;
     await this.pc.setRemoteDescription(message.payload);
     await this.flushCandidates();
     await this.description('answer');
    }else if(message.kind==='answer'){
     await this.pc.setRemoteDescription(message.payload);
     await this.flushCandidates();
    }else if(message.kind==='candidate'&&message.payload){
     this.receivedCandidates++;
     if(this.pc.remoteDescription)await this.addCandidate(message.payload);else this.queue.push(message.payload);
    }
    this.cursor=message.seq;
   }catch(error){this.fail(message.kind,error);this.stop();return;}
  }
 }catch(error){if(!this.stopped){this.onState('lost');if(this.abort.signal.aborted||error instanceof Error&&['session_ended','owner_required','session_denied'].includes(error.message))this.stop(false);}}finally{this.pulling=false;}}
 async consent(allowed:boolean){this.onConsent(allowed);if(this.channel?.readyState==='open')this.channel.send(JSON.stringify({kind:'consent',allowed}));await liveRequest('phone/consent',{id:this.id,allowed},this.token,this.abort.signal);}
 stop(notify=true){if(this.stopped)return;this.stopped=true;clearInterval(this.timer);clearInterval(this.watchdog);this.abort.abort();this.stream?.getTracks().forEach(track=>track.stop());this.pc.getReceivers().forEach(receiver=>receiver.track?.stop());this.channel?.close();this.pc.close();this.freshness.reset();this.onStream(null);this.onState('stopped');if(notify)void fetch('/lc-api/'+this.role+'/stop',{method:'POST',headers:{'content-type':'application/json',...(this.token?{authorization:'Bearer '+this.token}:{})},body:JSON.stringify({id:this.id}),keepalive:true}).catch(()=>{});}
}
