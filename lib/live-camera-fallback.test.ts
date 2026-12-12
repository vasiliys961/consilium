import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {fileFallbackHttp} from './live-camera/file-fallback.ts';
test('LC1a explicit fallback reuses the phone file queue with receipt/ack/dedup, rejects foreign origins and never needs the shared relay ports',async()=>{
 let origin='';const server=createServer((req,res)=>file(req,res));const file=fileFallbackHttp('https://synthetic-lan.invalid:3247',false);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
 const post=(path:string,body:unknown={},source=origin)=>fetch(origin+'/api/phone/'+path,{method:'POST',headers:{origin:source,'content-type':'application/json'},body:JSON.stringify(body)});
 try{
  assert.equal((await post('session',{},'https://foreign.invalid')).status,403);
  const session=await(await post('session')).json();assert.equal(session.phoneOrigin,'https://synthetic-lan.invalid:3247');assert.ok(Date.parse(session.expiresAt)-Date.now()<21*60_000);
  const payload={token:session.token,name:'SYNTHETIC.txt',dataUrl:'data:text/plain;base64,U1lOVEhFVElD',requestId:'12345678-test-file'};
  const receipt=await(await post('upload',payload)).json();assert.equal(receipt.id,1);assert.equal((await(await post('upload',payload)).json()).id,1);
  assert.equal((await(await post('status',{token:session.token,id:1})).json()).status,'pending');
  const files=await(await fetch(origin+'/api/phone/events?token='+session.token)).json();assert.equal(files.files.length,1);assert.equal(files.files[0].dataUrl,payload.dataUrl);
  const acknowledged=await(await fetch(origin+'/api/phone/events?token='+session.token+'&since=1')).json();assert.equal(acknowledged.files.length,0);
  assert.equal((await(await post('status',{token:session.token,id:1})).json()).status,'delivered');
  assert.equal((await post('upload',{...payload,token:'unknown'})).status,404);
 }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
