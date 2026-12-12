import test from 'node:test';import assert from 'node:assert/strict';import {bindReceiverLifecycle} from './live-camera/receiver-lifecycle.ts';
test('covering the receiving computer with Safari/chat must not stop the phone session; leaving still stops once',()=>{
 const page=new EventTarget();let stops=0;const detach=bindReceiverLifecycle(page,()=>{stops++;});
 page.dispatchEvent(new Event('visibilitychange'));page.dispatchEvent(new Event('blur'));assert.equal(stops,0);
 page.dispatchEvent(new Event('pagehide'));assert.equal(stops,1);detach();assert.equal(stops,1);
});
test('unmounting the receiver stops it and detaches pagehide',()=>{const page=new EventTarget();let stops=0;const detach=bindReceiverLifecycle(page,()=>{stops++;});detach();page.dispatchEvent(new Event('pagehide'));assert.equal(stops,1);});
