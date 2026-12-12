import test from 'node:test';import assert from 'node:assert/strict';import {LiveSessions} from './live-camera/session-store.ts';import {FRAME_TTL_MS,FRAME_MAX_BYTES,jpegDimensions} from './live-camera/frame-limits.ts';
export const jpeg=()=>new Uint8Array([255,216,255,192,0,17,8,0,2,0,3,3,1,17,0,2,17,0,3,17,0,255,217]);
const caseId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
function setup(){let now=1000;const s=new LiveSessions(()=>now),owner=s.owner(),r=s.create(owner,caseId,'https-frames'),p=s.claim(r.invite,true,false,'https-frames');return {s,owner,r,p,advance:(ms=300)=>{now+=ms;}};}
test('local frames require correct roles, separate still consent and acknowledgement of a recent decoded frame',()=>{
 const {s,owner,r,p}=setup();try{
  assert.throws(()=>s.beginFrame(r.id,owner));assert.throws(()=>s.beginFrameRead(r.id,p.phoneToken,0));
  const bytes=jpeg(),upload=s.beginFrame(r.id,p.phoneToken);upload.commit(bytes,1,true);bytes[0]=0;
  assert.throws(()=>s.capture(r.id,owner,caseId));const read=s.beginFrameRead(r.id,owner,0);assert.equal(read.frame?.seq,1);assert.equal(read.frame?.bytes[0],255);assert.equal(read.frame?.width,3);read.release();
  s.acknowledgeFrame(r.id,owner,1);assert.equal(s.poll(r.id,p.phoneToken,'phone',0).receiverReady,true);
  assert.equal(typeof s.capture(r.id,owner,caseId,1).captureId,'string');s.consent(r.id,p.phoneToken,false);assert.throws(()=>s.capture(r.id,owner,caseId));
 }finally{s.clear();}
});
test('local frame slots enforce rate, size, JPEG dimensions, sequence and one request in flight',()=>{
 const {s,owner,r,p,advance}=setup();try{
  assert.deepEqual(jpegDimensions(jpeg()),{width:3,height:2});const large=jpeg();large[9]=255;large[10]=255;assert.equal(jpegDimensions(large),null);
  const first=s.beginFrame(r.id,p.phoneToken);assert.throws(()=>s.beginFrame(r.id,p.phoneToken));first.commit(jpeg(),1,true);assert.throws(()=>s.beginFrame(r.id,p.phoneToken));
  const read=s.beginFrameRead(r.id,owner,0);assert.throws(()=>s.beginFrameRead(r.id,owner,0));read.release();assert.throws(()=>s.beginFrameRead(r.id,owner,0));
  advance();const oversized=s.beginFrame(r.id,p.phoneToken);assert.throws(()=>oversized.commit(new Uint8Array(FRAME_MAX_BYTES+1),2,true));oversized.cancel();
  advance();const replay=s.beginFrame(r.id,p.phoneToken);assert.throws(()=>replay.commit(jpeg(),1,true));replay.cancel();
 }finally{s.clear();}
});
test('only the current frame is returned; stale/frozen/late frames cannot enable capture or revive Stop',()=>{
 const {s,owner,r,p,advance}=setup();try{
  s.beginFrame(r.id,p.phoneToken).commit(jpeg(),1,true);advance();s.beginFrame(r.id,p.phoneToken).commit(jpeg(),2,false);
  const latest=s.beginFrameRead(r.id,owner,0);assert.equal(latest.frame?.seq,2);latest.release();s.acknowledgeFrame(r.id,owner,2);assert.throws(()=>s.capture(r.id,owner,caseId));
  advance(FRAME_TTL_MS);const expired=s.beginFrameRead(r.id,owner,0);assert.equal(expired.frame,null);expired.release();assert.throws(()=>s.acknowledgeFrame(r.id,owner,2));assert.throws(()=>s.capture(r.id,owner,caseId));
  const late=s.beginFrame(r.id,p.phoneToken);advance(FRAME_TTL_MS);assert.throws(()=>late.commit(jpeg(),3,true));late.cancel();
  const stopped=s.beginFrame(r.id,p.phoneToken);s.stop(r.id,owner,'owner');assert.throws(()=>stopped.commit(jpeg(),4,true));assert.throws(()=>s.beginFrameRead(r.id,owner,0));
 }finally{s.clear();}
});
test('room transport is fixed; a wrong-mode QR does not consume the invitation',()=>{
 const s=new LiveSessions(),owner=s.owner(),room=s.create(owner,caseId,'https-frames');try{assert.throws(()=>s.claim(room.invite,true,false,'webrtc'));const p=s.claim(room.invite,true,false,'https-frames');assert.equal(p.transport,'https-frames');assert.throws(()=>s.signal(room.id,owner,'owner','offer',{type:'offer',sdp:'synthetic'}));}finally{s.clear();}
});
