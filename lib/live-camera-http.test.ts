import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {liveHttp} from './live-camera/http.ts';import {LiveSessions} from './live-camera/session-store.ts';
test('LC1a HTTP validates host/origin, uses HttpOnly owner credentials, scopes phone capabilities and does not consume on viewing',async()=>{
 const store=new LiveSessions();let host='';const server=createServer((req,res)=>liveHttp(store,{hosts:[host],phoneOrigin:'https://lan.invalid:3247',secure:false})(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));host='127.0.0.1:'+(server.address() as {port:number}).port;const origin='http://'+host;
 const post=(path:string,body:unknown,headers:Record<string,string>={})=>fetch(origin+'/lc-api/'+path,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)});
 try{
 assert.equal((await post('owner',{}, {origin:'https://foreign.invalid'})).status,403);
 const owner=await post('owner',{});const cookie=owner.headers.get('set-cookie')!;assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Strict/);const headers={cookie:cookie.split(';')[0]};
 const room=await(await post('rooms',{caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},headers)).json();assert.equal(typeof room.invite,'string');assert.equal((await fetch(origin+'/lc-api/phone/claim')).status,404);
 const phone=await(await post('phone/claim',{invite:room.invite,streamConsent:true,captureConsent:true})).json();assert.equal('caseId'in phone,false);const poll=await fetch(origin+'/lc-api/owner/poll?id='+room.id,{headers});assert.equal(poll.status,200);assert.match(poll.headers.get('set-cookie')??'',/HttpOnly; SameSite=Strict; Path=\/; Max-Age=1200/);assert.equal((await post('phone/claim',{invite:room.invite,streamConsent:true})).status,410);
 assert.equal((await post('rooms',{caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},{authorization:'Bearer '+phone.phoneToken})).status,401);
 assert.equal((await post('owner/capture',{id:room.id,caseId:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'},headers)).status,403);
 const frame=await(await post('owner/capture',{id:room.id,caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},headers)).json();assert.equal(typeof frame.captureId,'string');
 assert.equal((await post('phone/stop',{id:room.id,reason:'background'},{authorization:'Bearer '+phone.phoneToken})).status,200);assert.equal((await post('owner/capture',{id:room.id,caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'},headers)).status,410);const ended=await(await fetch(origin+'/lc-api/owner/poll?id='+room.id,{headers})).json();assert.equal(ended.reason,'phone_background');const denied=await(await fetch(origin+'/lc-api/phone/poll?id='+room.id,{headers:{authorization:'Bearer wrong'}})).json();assert.equal(denied.reason,undefined);
 }finally{store.clear();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
