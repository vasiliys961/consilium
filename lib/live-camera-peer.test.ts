import test from 'node:test';import assert from 'node:assert/strict';
import {LivePeer} from './live-camera/peer.ts';
test('LC1a a rejected queued ICE candidate cannot discard later candidates or prevent the SDP answer; diagnostics omit addresses',async()=>{
 const previousPc=globalThis.RTCPeerConnection,previousFetch=globalThis.fetch;
 const attempted:string[]=[],signals:Record<string,unknown>[]=[];let answered!:()=>void;const answer=new Promise<void>(resolve=>{answered=resolve;});
 class FakePeer{
  remoteDescription:unknown=null;localDescription={toJSON:()=>({type:'answer',sdp:'synthetic SDP'})};iceGatheringState='complete';connectionState='new';iceConnectionState='new';signalingState='stable';
  addTrack(){} getReceivers(){return [];}close(){} async getStats(){return new Map();}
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
 try{await answer;assert.deepEqual(attempted,['bad','good']);assert.equal(signals.filter(s=>s.kind==='answer').length,1);const diagnostics=await peer.diagnostics();assert.equal(diagnostics.addedCandidates,1);assert.equal(diagnostics.rejectedCandidates,1);assert.equal(diagnostics.failures[0].name,'OperationError');assert.doesNotMatch(JSON.stringify(diagnostics),/contains an address|synthetic SDP|"candidate"\s*:/);assert.equal(peer.canCapture(),false);}finally{peer.stop(false);globalThis.fetch=previousFetch;globalThis.RTCPeerConnection=previousPc;}
});
