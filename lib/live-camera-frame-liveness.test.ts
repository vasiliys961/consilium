import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FrameLiveness} from './live-camera/frame-liveness.ts';
test('QR scanning does not trip media loss; camera permission has a bounded initial grace',()=>{
 let now=0;const owner=new FrameLiveness('owner',()=>now);
 for(now=1000;now<=119000;now+=1000){owner.poll(false);assert.equal(owner.expired(),false);}
 owner.poll(true);now+=29000;owner.poll(true);assert.equal(owner.expired(),false);
 now+=1001;owner.poll(true);assert.equal(owner.expired(),true);
});
test('established frame loss and control loss reach the terminal deadline',()=>{
 let now=0;const phone=new FrameLiveness('phone',()=>now);
 now=29000;phone.poll(true);assert.equal(phone.expired(),false);
 phone.frame();now+=8000;phone.poll(true);assert.equal(phone.expired(),false);
 now++;phone.poll(true);assert.equal(phone.expired(),true);
 const owner=new FrameLiveness('owner',()=>now);now+=8001;assert.equal(owner.expired(),true);
});
