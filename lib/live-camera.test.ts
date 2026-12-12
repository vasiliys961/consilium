import test from 'node:test';import assert from 'node:assert/strict';
import {LiveSessions,INVITE_MS,PEER_TIMEOUT_MS} from './live-camera/session-store.ts';import {FrameFreshness} from './live-camera/freshness.ts';
const caseId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
test('LC1a invitations are single-use, expire and never disclose the case to a phone',()=>{let now=1;const s=new LiveSessions(()=>now),owner=s.owner(),r=s.create(owner,caseId);assert.equal('caseId'in r,false);const p=s.claim(r.invite,true);assert.equal('caseId'in p,false);assert.throws(()=>s.claim(r.invite,true));const next=s.create(owner,caseId);now+=INVITE_MS+1;assert.throws(()=>s.claim(next.invite,true));});
test('LC1a roles, host-only candidates, capture consent and immutable case binding are enforced',()=>{const s=new LiveSessions(),o=s.owner(),r=s.create(o,caseId),p=s.claim(r.invite,false);assert.throws(()=>s.capture(r.id,o,caseId));assert.throws(()=>s.signal(r.id,p.phoneToken,'phone','offer',{type:'offer',sdp:'synthetic'}));assert.throws(()=>s.signal(r.id,o,'owner','candidate',{candidate:'candidate:1 typ relay'}));s.signal(r.id,o,'owner','candidate',{candidate:'candidate:1 typ host generation 0'});assert.equal(s.poll(r.id,p.phoneToken,'phone',0).signals.length,1);s.consent(r.id,p.phoneToken,true);assert.throws(()=>s.capture(r.id,o,'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'));const frame=s.capture(r.id,o,caseId);assert.deepEqual(s.commit(r.id,o,caseId,frame.captureId),frame);assert.deepEqual(s.commit(r.id,o,caseId,frame.captureId),frame);s.consent(r.id,p.phoneToken,false);assert.throws(()=>s.commit(r.id,o,caseId,frame.captureId));});
test('LC1a Stop and peer timeout remove session capability; creating a new room retires the old room',()=>{let now=1;const s=new LiveSessions(()=>now),o=s.owner(),r=s.create(o,caseId),p=s.claim(r.invite,true);s.stop(r.id,p.phoneToken,'phone');assert.throws(()=>s.poll(r.id,o,'owner',0));const next=s.create(o,caseId);s.claim(next.invite,true);now+=PEER_TIMEOUT_MS+1;assert.throws(()=>s.poll(next.id,o,'owner',0));});
test('LC1a freshness requires decoded progress, visible change and fresh sender progress; old/replayed heartbeats cannot revive it',()=>{let now=100;const f=new FrameFreshness(()=>now);f.frame('a');f.remote(1);assert.equal(f.fresh(),false);now+=100;f.frame('b');f.remote(2);assert.equal(f.fresh(),true);now+=1600;f.remote(2);assert.equal(f.fresh(),false);f.frame('c');f.remote(3);assert.equal(f.fresh(),true);now+=3600;f.frame('c');f.remote(4);assert.equal(f.fresh(),false);f.reset();assert.equal(f.fresh(),false);});

test('LC1a bundled SDP rejects non-host ICE too',()=>{const s=new LiveSessions(),owner=s.owner(),r=s.create(owner,caseId);s.claim(r.invite,true);assert.throws(()=>s.signal(r.id,owner,'owner','offer',{type:'offer',sdp:'v=0\r\na=candidate:1 1 udp 1 192.0.2.1 1000 typ relay\r\n'}));assert.doesNotThrow(()=>s.signal(r.id,owner,'owner','offer',{type:'offer',sdp:'v=0\r\na=candidate:1 1 udp 1 192.0.2.1 1000 typ host\r\n'}));});

test('an active paired session retains the same identity/consent beyond twenty minutes; idle peers and Stop still end it',()=>{
 let now=1;const s=new LiveSessions(()=>now),owner=s.owner(),r=s.create(owner,caseId),phone=s.claim(r.invite,true);
 for(let i=0;i<300;i++){now+=5000;const status=s.poll(r.id,owner,'owner',0);assert.equal(status.captureAllowed,true);s.poll(r.id,phone.phoneToken,'phone',0);}
 assert.ok(now>20*60_000);assert.equal(typeof s.capture(r.id,owner,caseId).captureId,'string');
 now+=PEER_TIMEOUT_MS+1;assert.throws(()=>s.poll(r.id,owner,'owner',0));
});
test('polling an unused invitation cannot extend its two-minute lifetime',()=>{
 let now=1;const s=new LiveSessions(()=>now),owner=s.owner(),r=s.create(owner,caseId);
 now+=INVITE_MS-1;s.poll(r.id,owner,'owner',0);now+=2;assert.throws(()=>s.claim(r.invite,true));
});

test('ended-session reasons are transient, role-authorized and do not re-enable an expired capability',()=>{
 let now=1;const s=new LiveSessions(()=>now),owner=s.owner(),room=s.create(owner,caseId),phone=s.claim(room.invite,true);
 s.stop(room.id,phone.phoneToken,'phone','background');
 assert.throws(()=>s.poll(room.id,owner,'owner',0),error=>Boolean(error&&typeof error==='object'&&'reason'in error&&error.reason==='phone_background'));
 assert.throws(()=>s.poll(room.id,'foreign-phone','phone',0),error=>Boolean(error&&typeof error==='object'&&'reason'in error&&error.reason===undefined));
 assert.throws(()=>s.capture(room.id,owner,caseId));
 now+=INVITE_MS+1;assert.throws(()=>s.poll(room.id,owner,'owner',0),error=>Boolean(error&&typeof error==='object'&&'reason'in error&&error.reason===undefined));
});
