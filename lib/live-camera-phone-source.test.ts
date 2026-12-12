import test from 'node:test';import assert from 'node:assert/strict';import {claimPhoneSource} from './live-camera/phone-source.ts';
const credential={id:'synthetic-room',phoneToken:'synthetic-phone-role'};
test('Stop before a delayed phone claim resolves releases it without ever asking for the camera',async()=>{
 let active=true,acquires=0,claims=0,releases=0,resolve!:(value:typeof credential)=>void;
 const claim=new Promise<typeof credential>(done=>{resolve=done;});
 const started=claimPhoneSource({claim:()=>claim,acquire:async()=>{acquires++;throw Error('camera must not open');},current:()=>active,claimed:()=>{claims++;},release:async()=>{releases++;}});
 active=false;resolve(credential);assert.equal(await started,null);assert.equal(acquires,0);assert.equal(claims,0);assert.equal(releases,1);
});
test('Stop while the camera permission prompt is pending stops a late stream and never hands it to a peer',async()=>{
 let active=true,stops=0,releases=0,resolve!:(value:MediaStream)=>void;
 const permission=new Promise<MediaStream>(done=>{resolve=done;});
 const started=claimPhoneSource({claim:async()=>credential,acquire:()=>permission,current:()=>active,claimed:()=>{},release:async()=>{releases++;}});
 await Promise.resolve();active=false;resolve({getTracks:()=>[{stop:()=>{stops++;}}]} as unknown as MediaStream);
 assert.equal(await started,null);assert.equal(stops,1);assert.equal(releases,1);
});
test('an active phone start acquires once; camera refusal releases the claimed session',async()=>{
 let acquires=0,releases=0;const stream={getTracks:()=>[]} as unknown as MediaStream;
 const options={claim:async()=>credential,acquire:async()=>{acquires++;return stream;},current:()=>true,claimed:()=>{},release:async()=>{releases++;}};
 assert.equal((await claimPhoneSource(options))?.stream,stream);assert.equal(acquires,1);assert.equal(releases,0);
 await assert.rejects(claimPhoneSource({...options,acquire:async()=>{throw new DOMException('denied','NotAllowedError');}}));assert.equal(releases,1);
});
