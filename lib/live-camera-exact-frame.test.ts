import test from 'node:test';import assert from 'node:assert/strict';import {PNG} from 'pngjs';
import {HttpsFramePeer} from './live-camera/https-peer.ts';import {captureVideo} from './live-camera/capture.ts';import {LiveSessions,INVITE_MS} from './live-camera/session-store.ts';import {FRAME_TTL_MS} from './live-camera/frame-limits.ts';

test('actual HTTPS receiver never exposes unacknowledged or expired B; saved PNG remains exact acknowledged A',async(t)=>{
 let now=100,sequence=1,ackB:()=>void=()=>{};t.mock.method(performance,'now',()=>now);
 const hadDocument=Object.hasOwn(globalThis,'document'),oldDocument=globalThis.document,oldBitmap=globalThis.createImageBitmap;
 const canvas=()=>{let color=[0,0,0,255];return {width:2,height:2,captureStream:()=>({getTracks:()=>[]}),getContext:()=>({drawImage:(image:{color:number[]})=>{color=image.color;}}),toDataURL:()=>{const png=new PNG({width:2,height:2});for(let i=0;i<png.data.length;i+=4)png.data.set(color,i);return 'data:image/png;base64,'+PNG.sync.write(png).toString('base64');}};};
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>canvas()}});
 globalThis.createImageBitmap=(async()=>({width:2,height:2,color:sequence===1?[255,0,0,255]:[0,0,255,255],close(){}})) as unknown as typeof createImageBitmap;
 t.mock.method(globalThis,'fetch',async(input:string)=>{
  if(input.includes('/poll'))return Response.json({transport:'https-frames',claimed:true,captureAllowed:true});
  if(input.includes('/frame-ack')){if(sequence===2)await new Promise<void>(resolve=>{ackB=resolve;});return Response.json({seq:sequence});}
  return new Response(new Blob(['SYNTHETIC JPEG decoded by controlled bitmap']),{headers:{'x-lc-sequence':String(sequence),'x-lc-remaining-ms':String(FRAME_TTL_MS),'x-lc-fresh':'1'}});
 });
 const peer=new HttpsFramePeer({role:'owner',id:'synthetic',onStream(){},onState(){},onConsent(){}});
 const receive=()=> (peer as unknown as {receive():Promise<void>}).receive();
 try{
  peer.frame('red1');now=101;peer.frame('red2');await receive();assert.equal(peer.canCapture(),true);
  const video={readyState:2,videoWidth:2,videoHeight:2} as HTMLVideoElement;
  const a=captureVideo(video,peer,'capture-A','synthetic-case');assert.equal(a.frameSequence,1);assert.deepEqual([...PNG.sync.read(Buffer.from(a.image.split(',')[1],'base64')).data.slice(0,4)],[255,0,0,255]);
  sequence=2;now=400;const pending=receive();for(let i=0;i<10;i++)await Promise.resolve();
  assert.equal(peer.confirmedFrame().frameSequence,1);assert.equal(peer.confirmedFrame().image,a.image,'B is still waiting for ACK; snapshot must be A');
  now=400+FRAME_TTL_MS;ackB();await pending;assert.equal(peer.canCapture(),false);assert.throws(()=>peer.confirmedFrame());
  assert.deepEqual([...PNG.sync.read(Buffer.from(a.image.split(',')[1],'base64')).data.slice(0,4)],[255,0,0,255],'already captured PNG cannot change after expiry/late ACK');
 }finally{peer.stop(false);if(hadDocument)Object.defineProperty(globalThis,'document',{configurable:true,value:oldDocument});else Reflect.deleteProperty(globalThis,'document');if(oldBitmap)globalThis.createImageBitmap=oldBitmap;else Reflect.deleteProperty(globalThis,'createImageBitmap');}
});
test('HTTPS capture and commit tickets bind exact acknowledged sequence; consent revoke and expiry reject reuse',()=>{
 let now=100;const s=new LiveSessions(()=>now),owner=s.owner(),caseId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',r=s.create(owner,caseId,'https-frames'),phone=s.claim(r.invite,true);
 const jpeg=new Uint8Array([255,216,255,192,0,11,8,0,2,0,2,1,1,17,0,255,217]);
 try{s.beginFrame(r.id,phone.phoneToken).commit(jpeg,1,true);const read=s.beginFrameRead(r.id,owner,0);read.release();s.acknowledgeFrame(r.id,owner,1);
 assert.throws(()=>s.capture(r.id,owner,caseId));assert.throws(()=>s.capture(r.id,owner,caseId,2));const a=s.capture(r.id,owner,caseId,1);assert.equal(a.frameSequence,1);
 assert.throws(()=>s.commit(r.id,owner,caseId,a.captureId,2));assert.deepEqual(s.commit(r.id,owner,caseId,a.captureId,1),a);
 s.consent(r.id,phone.phoneToken,false);assert.throws(()=>s.commit(r.id,owner,caseId,a.captureId,1));s.consent(r.id,phone.phoneToken,true);const b=s.capture(r.id,owner,caseId,1);
 for(let elapsed=0;elapsed<INVITE_MS;elapsed+=1000){now+=1000;s.poll(r.id,owner,'owner',0);s.poll(r.id,phone.phoneToken,'phone',0);}
 assert.throws(()=>s.commit(r.id,owner,caseId,b.captureId,1));
 }finally{s.clear();}
});
