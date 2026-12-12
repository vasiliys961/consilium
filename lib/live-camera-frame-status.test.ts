import test from 'node:test';
import assert from 'node:assert/strict';
import {frameStatus} from './live-camera/frame-status.ts';
import {LiveSessions} from './live-camera/session-store.ts';
test('transport reports retain bounded numeric counters and fixed errors only',()=>{
 assert.deepEqual(frameStatus({encoded:3,uploaded:2,width:1280,httpStatus:413,error:'frame_size',token:'secret',pixels:'private',address:'private',readyState:-1,errors:Infinity,emptyBlob:'2'}),{encoded:3,uploaded:2,width:1280,httpStatus:413,error:'frame_size'});
 assert.deepEqual(frameStatus({encoded:10000001,error:'arbitrary private text'}),{});
 assert.deepEqual(frameStatus(null),{});assert.deepEqual(frameStatus([]),{});
});
test('only the paired phone can update its transport report and a report never revives a stopped room',()=>{
 const s=new LiveSessions(),owner=s.owner(),room=s.create(owner,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','https-frames'),phone=s.claim(room.invite,false);
 try{s.poll(room.id,phone.phoneToken,'phone',0,{encoded:2});assert.deepEqual(s.poll(room.id,owner,'owner',0,{encoded:999}).phoneStatus,{encoded:2});assert.throws(()=>s.poll(room.id,'foreign','phone',0,{encoded:999}));s.stop(room.id,owner,'owner');assert.throws(()=>s.poll(room.id,phone.phoneToken,'phone',0,{encoded:3}));}finally{s.clear();}
});
