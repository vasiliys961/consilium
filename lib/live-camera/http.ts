import {CAMERA_CLIENT_REVISION} from './client-version.ts';
import {FRAME_MAX_BYTES} from './frame-limits.ts';
import type {IncomingMessage,ServerResponse} from 'node:http';
import {LiveSessions,LiveError} from './session-store.ts';
export const loopback=(address:string|undefined)=>Boolean(address&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address));
export function liveHttp(store:LiveSessions,config:{hosts:string[];phoneOrigin:string;secure:boolean;synthetic?:boolean;frames?:boolean}){
 const cookieName=config.secure?'__Host-lc1a-owner':'lc1a-loopback-owner';
 return async(req:IncomingMessage,res:ServerResponse)=>{
  const reply=(data:unknown,status=200)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
  try{
   const host=req.headers.host??'';if(!config.hosts.includes(host))throw new LiveError('host_denied',403);
   const url=new URL(req.url??'/',`${config.secure?'https':'http'}://${host}`);
   if(req.method!=='POST'&&req.method!=='GET')throw new LiveError('method',405);
   if(req.method==='POST'&&req.headers.origin!==url.origin)throw new LiveError('origin_denied',403);
   const cookies=req.headers.cookie??'',owner=cookies.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)??'';
   const phone=req.headers.authorization?.replace(/^Bearer /,'')??'';
   if(url.pathname==='/lc-api/phone/frame'&&req.method==='POST'){
    if(!config.frames)throw new LiveError('transport_disabled',403);
    const slot=store.beginFrame(String(url.searchParams.get('id')??''),phone);
    try{
     if(req.headers['content-type']!=='image/jpeg')throw new LiveError('frame_type');
     if(Number(req.headers['content-length'])>FRAME_MAX_BYTES)throw new LiveError('frame_size',413);
     const chunks:Buffer[]=[];let size=0;const deadline=setTimeout(()=>{slot.cancel();req.destroy();},1500);deadline.unref?.();
     try{for await(const chunk of req){size+=chunk.length;if(size>FRAME_MAX_BYTES)throw new LiveError('frame_size',413);chunks.push(chunk);}}finally{clearTimeout(deadline);}
     return reply(slot.commit(Buffer.concat(chunks),Number(url.searchParams.get('seq')),url.searchParams.get('fresh')==='1'));
    }finally{slot.cancel();}
   }
   if(url.pathname==='/lc-api/owner/frame'&&req.method==='GET'){
    if(!config.frames)throw new LiveError('transport_disabled',403);
    const read=store.beginFrameRead(String(url.searchParams.get('id')??''),owner,Number(url.searchParams.get('since')??0));
    const release=()=>read.release();res.once('finish',release);res.once('close',release);
    if(!read.frame){res.writeHead(204,{'cache-control':'no-store'});res.end();return;}
    const frame=read.frame;res.writeHead(200,{'content-type':'image/jpeg','cache-control':'no-store','x-content-type-options':'nosniff','x-lc-sequence':String(frame.seq),'x-lc-fresh':frame.fresh?'1':'0','x-lc-remaining-ms':String(read.remaining)});res.end(frame.bytes);return;
   }
   let body:Record<string,any>={};if(req.method==='POST'){let raw='';for await(const part of req){raw+=part.toString();if(raw.length>128_000)throw new LiveError('size',413);}try{body=JSON.parse(raw||'{}');}catch{throw new LiveError('json');}if(!body||Array.isArray(body)||typeof body!=='object')throw new LiveError('json');}
   const post=req.method==='POST',role=url.pathname.includes('/phone/')?'phone' as const:'owner' as const,secret=role==='phone'?phone:owner,id=String(body.id??url.searchParams.get('id')??'');
   if(url.pathname==='/lc-api/owner'&&post){if(!loopback(req.socket.remoteAddress))throw new LiveError('local_physician_only',403);const credential=store.owner();res.setHeader('set-cookie',`${cookieName}=${credential}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1200${config.secure?'; Secure':''}`);return reply({ready:true,phoneOrigin:config.phoneOrigin});}
   if(url.pathname==='/lc-api/rooms'&&post){const transport=body.transport??'webrtc';if(transport==='https-frames'&&!config.frames)throw new LiveError('transport_disabled',403);return reply(store.create(owner,String(body.caseId??''),transport));}
   if(url.pathname==='/lc-api/phone/claim'&&post){if(config.frames&&body.clientRevision!==CAMERA_CLIENT_REVISION)throw new LiveError('client_refresh_required',409);if(body.streamConsent!==true||typeof body.invite!=='string')throw new LiveError('consent_required');if(body.synthetic===true&&!config.synthetic)throw new LiveError('synthetic_disabled',403);return reply(store.claim(body.invite,body.captureConsent===true,body.synthetic===true,body.transport));}
   if(['/lc-api/owner/poll','/lc-api/phone/poll'].includes(url.pathname)&&!post){let report:unknown;const raw=url.searchParams.get('status');if(role==='phone'&&raw&&raw.length<=1500){try{report=JSON.parse(raw);}catch{}}const status=store.poll(id,secret,role,Number(url.searchParams.get('since'))||0,report);if(role==='owner')res.setHeader('set-cookie',`${cookieName}=${owner}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1200${config.secure?'; Secure':''}`);return reply(status);}
   if(['/lc-api/owner/signal','/lc-api/phone/signal'].includes(url.pathname)&&post){store.signal(id,secret,role,body.kind,body.payload);return reply({ok:true});}
   if(url.pathname==='/lc-api/owner/frame-ack'&&post){if(!config.frames)throw new LiveError('transport_disabled',403);return reply(store.acknowledgeFrame(id,owner,Number(body.seq)));}
   if(url.pathname==='/lc-api/phone/consent'&&post){store.consent(id,phone,body.allowed===true);return reply({ok:true});}
   if(url.pathname==='/lc-api/owner/capture'&&post)return reply(store.capture(id,owner,String(body.caseId??''),body.frameSequence===undefined?undefined:Number(body.frameSequence)));
   if(url.pathname==='/lc-api/owner/commit'&&post)return reply(store.commit(id,owner,String(body.caseId??''),String(body.captureId??''),body.frameSequence===undefined?undefined:Number(body.frameSequence)));
   if(['/lc-api/owner/stop','/lc-api/phone/stop'].includes(url.pathname)&&post){store.stop(id,secret,role,body.reason);return reply({ok:true});}
   throw new LiveError('not_found',404);
  }catch(error){const known=error instanceof LiveError;reply({error:known?error.code:'request_failed',...(known&&error.reason?{reason:error.reason}:{})},known?error.status:400);}
 };
}
