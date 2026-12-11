import test from 'node:test';
import assert from 'node:assert/strict';
import {hubBridgeCompatible,hubBridgeDownloads} from './bridge-protocol.ts';
import {pairHubDeviceBridge,cancelHubDeviceBridge} from '../../lib/hub-device-bridge.ts';

test('one negotiated protocol accepts both desktop platforms and keeps legacy pairing',async()=>{
 for(const version of ['0.2.0','0.3.1']){
  const session=await pairHubDeviceBridge('01234567',new AbortController().signal,async(_url,init)=>{
   assert.equal(JSON.parse(init?.body as string).code,'01234567');
   return Response.json({version,protocolVersion:1,capabilities:['file-export','cancel'],token:'T'.repeat(43),expiresIn:900});
  });
  assert.deepEqual(session.capabilities,['file-export','cancel']);
 }
 assert.ok(hubBridgeCompatible({version:'0.1.0'}));
 for(const value of [null,{}, {version:'0.2.0'}, {version:'0.2.0',protocolVersion:2,capabilities:['file-export']},{version:'0.2.0',protocolVersion:1,capabilities:['execute'] }])assert.equal(hubBridgeCompatible(value),false);
 await assert.rejects(()=>pairHubDeviceBridge('01234567',new AbortController().signal,async()=>Response.json({version:'0.2.0',protocolVersion:2,capabilities:['file-export'],token:'T'.repeat(43),expiresIn:900})),/pairing_format/);
});
test('download metadata accepts only bounded same-site preview packages',()=>{
 const item={os:'windows',url:'/downloads/opus-hub-bridge-windows-x64.zip',sha256:'a'.repeat(64),bytes:100,preview:true};
 assert.equal(hubBridgeDownloads({protocolVersion:1,downloads:[item,{...item,os:'macos',url:'/downloads/opus-hub-bridge-macos-universal.zip'}]}).length,2);
 for(const change of [{url:'https://external.invalid/app.zip'},{url:'/downloads/../app.zip'},{bytes:500*1024*1024},{sha256:'bad'},{preview:false},{os:'unverified'}])assert.equal(hubBridgeDownloads({protocolVersion:1,downloads:[{...item,...change}]}).length,0);
 assert.equal(hubBridgeDownloads({protocolVersion:2,downloads:[item]}).length,0);
});
test('cancellation is negotiated and uses the paired local endpoint without cookies',async()=>{
 let calls=0;
 const session={token:'T'.repeat(43),expires:Date.now()+10000};
 const fetcher:typeof fetch=async(url,init)=>{calls++;assert.equal(String(url),'http://127.0.0.1:9417/cancel');assert.equal(init?.credentials,'omit');assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer '+session.token);return Response.json({cancelled:true});};
 await cancelHubDeviceBridge(session,fetcher);assert.equal(calls,0);
 await cancelHubDeviceBridge({...session,capabilities:['cancel']},fetcher);assert.equal(calls,1);
});
