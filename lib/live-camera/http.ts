import type {IncomingMessage,ServerResponse} from 'node:http';
import {LiveSessions,LiveError} from './session-store.ts';
export const loopback=(address:string|undefined)=>Boolean(address&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address));
export function liveHttp(store:LiveSessions,config:{hosts:string[];phoneOrigin:string;secure:boolean;synthetic?:boolean}){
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
   let body:Record<string,any>={};if(req.method==='POST'){let raw='';for await(const part of req){raw+=part.toString();if(raw.length>128_000)throw new LiveError('size',413);}try{body=JSON.parse(raw||'{}');}catch{throw new LiveError('json');}if(!body||Array.isArray(body)||typeof body!=='object')throw new LiveError('json');}
   const post=req.method==='POST',role=url.pathname.includes('/phone/')?'phone' as const:'owner' as const,secret=role==='phone'?phone:owner,id=String(body.id??url.searchParams.get('id')??'');
   if(url.pathname==='/lc-api/owner'&&post){if(!loopback(req.socket.remoteAddress))throw new LiveError('local_physician_only',403);const credential=store.owner();res.setHeader('set-cookie',`${cookieName}=${credential}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1200${config.secure?'; Secure':''}`);return reply({ready:true,phoneOrigin:config.phoneOrigin});}
   if(url.pathname==='/lc-api/rooms'&&post)return reply(store.create(owner,String(body.caseId??'')));
   if(url.pathname==='/lc-api/phone/claim'&&post){if(body.streamConsent!==true||typeof body.invite!=='string')throw new LiveError('consent_required');if(body.synthetic===true&&!config.synthetic)throw new LiveError('synthetic_disabled',403);return reply(store.claim(body.invite,body.captureConsent===true,body.synthetic===true));}
   if(['/lc-api/owner/poll','/lc-api/phone/poll'].includes(url.pathname)&&!post){const status=store.poll(id,secret,role,Number(url.searchParams.get('since'))||0);if(role==='owner')res.setHeader('set-cookie',`${cookieName}=${owner}; HttpOnly; SameSite=Strict; Path=/; Max-Age=1200${config.secure?'; Secure':''}`);return reply(status);}
   if(['/lc-api/owner/signal','/lc-api/phone/signal'].includes(url.pathname)&&post){store.signal(id,secret,role,body.kind,body.payload);return reply({ok:true});}
   if(url.pathname==='/lc-api/phone/consent'&&post){store.consent(id,phone,body.allowed===true);return reply({ok:true});}
   if(url.pathname==='/lc-api/owner/capture'&&post)return reply(store.capture(id,owner,String(body.caseId??'')));
   if(url.pathname==='/lc-api/owner/commit'&&post)return reply(store.commit(id,owner,String(body.caseId??''),String(body.captureId??'')));
   if(['/lc-api/owner/stop','/lc-api/phone/stop'].includes(url.pathname)&&post){store.stop(id,secret,role,body.reason);return reply({ok:true});}
   throw new LiveError('not_found',404);
  }catch(error){const known=error instanceof LiveError;reply({error:known?error.code:'request_failed',...(known&&error.reason?{reason:error.reason}:{})},known?error.status:400);}
 };
}
