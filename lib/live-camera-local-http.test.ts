import {CAMERA_CLIENT_REVISION} from './live-camera/client-version.ts';
import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {LiveSessions} from './live-camera/session-store.ts';import {liveHttp} from './live-camera/http.ts';import {FRAME_MAX_BYTES} from './live-camera/frame-limits.ts';
const jpeg=()=>new Uint8Array([255,216,255,192,0,17,8,0,2,0,3,3,1,17,0,2,17,0,3,17,0,255,217]);
test('local binary HTTPS-adapter flow is gated, scoped, bounded and acknowledged before capture',async()=>{
 let now=1000,host='',enabled=false;const s=new LiveSessions(()=>now);const server=createServer((req,res)=>liveHttp(s,{hosts:[host],phoneOrigin:'https://local.invalid:3247',secure:false,frames:enabled})(req,res));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));host='127.0.0.1:'+(server.address() as {port:number}).port;const origin='http://'+host;
 const post=(path:string,body:unknown,extra:Record<string,string>={})=>fetch(origin+'/lc-api/'+path,{method:'POST',headers:{origin,'content-type':'application/json',...extra},body:JSON.stringify(body)});
 try{
  const auth=await post('owner',{}),owner={cookie:auth.headers.get('set-cookie')!.split(';')[0]};
  const request={caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',transport:'https-frames'};
  assert.equal((await post('rooms',request,owner)).status,403);enabled=true;
  const room=await(await post('rooms',request,owner)).json(),rejected=await post('phone/claim',{invite:room.invite,streamConsent:true,captureConsent:true,transport:'https-frames'});assert.equal(rejected.status,409);const phone=await(await post('phone/claim',{invite:room.invite,streamConsent:true,captureConsent:true,transport:'https-frames',clientRevision:CAMERA_CLIENT_REVISION})).json();const credential={authorization:'Bearer '+phone.phoneToken};
  const report=encodeURIComponent(JSON.stringify({encoded:3,uploadAttempts:2,error:'network',token:'must-not-retain'}));
  await fetch(origin+'/lc-api/phone/poll?id='+room.id+'&status='+report,{headers:credential});
  const observed=await(await fetch(origin+'/lc-api/owner/poll?id='+room.id,{headers:owner})).json();assert.deepEqual(observed.phoneStatus,{encoded:3,uploadAttempts:2,error:'network'});assert.equal(observed.frameSequence,0);
  const upload=(seq:number,bytes:Uint8Array,extra:Record<string,string>={})=>fetch(origin+'/lc-api/phone/frame?id='+room.id+'&seq='+seq+'&fresh=1',{method:'POST',headers:{origin,'content-type':'image/jpeg',...credential,...extra},body:new Uint8Array(bytes).buffer});
  assert.equal((await upload(1,jpeg(),{origin:'https://foreign.invalid'})).status,403);
  assert.equal((await upload(1,jpeg())).status,200);assert.equal((await upload(2,jpeg())).status,429);
  assert.equal((await fetch(origin+'/lc-api/owner/frame?id='+room.id,{headers:credential})).status,401);
  const received=await fetch(origin+'/lc-api/owner/frame?id='+room.id,{headers:owner});assert.equal(received.status,200);assert.equal(received.headers.get('content-type'),'image/jpeg');assert.equal(received.headers.get('x-lc-sequence'),'1');assert.deepEqual(new Uint8Array(await received.arrayBuffer()),jpeg());
  assert.equal((await post('owner/capture',{id:room.id,caseId:request.caseId},owner)).status,409);
  assert.equal((await post('owner/frame-ack',{id:room.id,seq:1},owner)).status,200);assert.equal((await post('owner/capture',{id:room.id,caseId:request.caseId,frameSequence:2},owner)).status,409);const captured=await post('owner/capture',{id:room.id,caseId:request.caseId,frameSequence:1},owner);assert.equal(captured.status,200);const ticket=await captured.json();assert.equal(ticket.frameSequence,1);assert.equal((await post('owner/commit',{id:room.id,caseId:request.caseId,captureId:ticket.captureId,frameSequence:2},owner)).status,409);assert.equal((await post('owner/commit',{id:room.id,caseId:request.caseId,captureId:ticket.captureId,frameSequence:1},owner)).status,200);
  now+=300;assert.equal((await upload(2,new Uint8Array(FRAME_MAX_BYTES+1))).status,413);
  await post('owner/stop',{id:room.id},owner);now+=300;assert.equal((await upload(3,jpeg())).status,410);
 }finally{s.clear();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
