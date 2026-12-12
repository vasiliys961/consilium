import test from 'node:test';import assert from 'node:assert/strict';
import {LivePeer} from './live-camera/peer.ts';
test('LC1a a rejected queued ICE candidate cannot discard later candidates or prevent the SDP answer; diagnostics omit addresses',async()=>{
 const previousPc=globalThis.RTCPeerConnection,previousFetch=globalThis.fetch;
 const attempted:string[]=[],signals:Record<string,unknown>[]=[];let answered!:()=>void;const answer=new Promise<void>(resolve=>{answered=resolve;});
 class FakePeer{
  remoteDescription:unknown=null;localDescription={toJSON:()=>({type:'answer',sdp:'synthetic SDP'})};iceGatheringState='complete';connectionState='new';iceConnectionState='new';signalingState='stable';
  addTrack(){} getReceivers(){return [];}close(){} async getStats(){return new Map([['local',{type:'local-candidate',address:'192.0.2.12',port:6000,candidateType:'host',protocol:'udp'}],['remote',{type:'remote-candidate',address:'192.0.2.99',port:6001,candidateType:'host'}],['pair',{type:'candidate-pair',localCandidateId:'local',remoteCandidateId:'remote',state:'in-progress',requestsSent:2,responsesReceived:0}]]);}
  async setRemoteDescription(value:unknown){this.remoteDescription=value;}
  async addIceCandidate(value:{candidate:string}){attempted.push(value.candidate);if(value.candidate==='bad')throw new DOMException('contains an address that must not be logged','OperationError');}
  async createAnswer(){return {type:'answer',sdp:'synthetic SDP'};}async setLocalDescription(){}
 }
 globalThis.RTCPeerConnection=FakePeer as unknown as typeof RTCPeerConnection;
 globalThis.fetch=async(input,options)=>{
  if(String(input).includes('/poll'))return Response.json({captureAllowed:false,signals:[{seq:1,kind:'candidate',payload:{candidate:'bad',sdpMid:'0',sdpMLineIndex:0}},{seq:2,kind:'candidate',payload:{candidate:'good',sdpMid:'0',sdpMLineIndex:0}},{seq:3,kind:'offer',payload:{type:'offer',sdp:'synthetic SDP'}}]});
  const body=JSON.parse(String(options?.body));signals.push(body);if(body.kind==='answer')answered();return Response.json({ok:true});
 };
 const peer=new LivePeer({role:'phone',id:'synthetic',onStream:()=>{},onState:()=>{},onConsent:()=>{}});
 try{await answer;assert.deepEqual(attempted,['bad','good']);assert.equal(signals.filter(s=>s.kind==='answer').length,1);const diagnostics=await peer.diagnostics();assert.equal(diagnostics.addedCandidates,1);assert.equal(diagnostics.rejectedCandidates,1);assert.equal(diagnostics.failures[0].name,'OperationError');assert.doesNotMatch(JSON.stringify(diagnostics),/contains an address|192\.0\.2|6000|6001|synthetic SDP|"candidate"\s*:/);assert.equal(peer.canCapture(),false);}finally{peer.stop(false);globalThis.fetch=previousFetch;globalThis.RTCPeerConnection=previousPc;}
});

test('Stop from either smartphone or computer releases both peers and tracks; only the initiator posts authenticated Stop',async()=>{
 const previousPc=globalThis.RTCPeerConnection,previousFetch=globalThis.fetch;
 class Channel{
  readyState='open';onmessage?: (event:{data:string})=>void;other?:Channel;
  send(data:string){queueMicrotask(()=>this.other?.onmessage?.({data}));}close(){this.readyState='closed';}
 }
 const pcs:FakePeer[]=[];
 class FakePeer{
  connectionState='new';iceConnectionState='new';iceGatheringState='new';signalingState='stable';
  channel=new Channel();closed=false;ondatachannel?: (event:{channel:Channel})=>void;receiverStops=0;
  constructor(){pcs.push(this);}addTransceiver(){}addTrack(){}createDataChannel(){return this.channel;}
  getReceivers(){return [{track:{stop:()=>{this.receiverStops++;}}}];}close(){this.closed=true;}async getStats(){return new Map();}
 }
 globalThis.RTCPeerConnection=FakePeer as unknown as typeof RTCPeerConnection;
 try{for(const initiator of ['owner','phone'] as const){
  const posts:string[]=[];let sourceStops=0;
  globalThis.fetch=async input=>{if(String(input).endsWith('/stop'))posts.push(String(input));return Response.json({claimed:false,captureAllowed:true,signals:[]});};
  const owner=new LivePeer({role:'owner',id:'synthetic',onStream:()=>{},onState:()=>{},onConsent:()=>{}});
  const phone=new LivePeer({role:'phone',id:'synthetic',token:'synthetic-role',stream:{getTracks:()=>[{stop:()=>{sourceStops++;}}],getVideoTracks:()=>[]} as unknown as MediaStream,onStream:()=>{},onState:()=>{},onConsent:()=>{}});
  const receiver=pcs.at(-2)!,sender=pcs.at(-1)!;receiver.channel.other=sender.channel;sender.channel.other=receiver.channel;sender.ondatachannel?.({channel:sender.channel});
  try{(initiator==='owner'?owner:phone).stop();await new Promise<void>(resolve=>queueMicrotask(resolve));assert.equal(receiver.closed,true);assert.equal(sender.closed,true);assert.equal(sourceStops,1);assert.deepEqual(posts,['/lc-api/'+initiator+'/stop']);assert.equal(owner.canCapture(),false);assert.equal((await phone.diagnostics()).sourceFresh,false);}finally{owner.stop(false);phone.stop(false);}
 }}finally{globalThis.fetch=previousFetch;globalThis.RTCPeerConnection=previousPc;}
});
