/** Adapter for the existing explicit phone-file transfer, isolated from live-video capabilities. */
import type {IncomingMessage,ServerResponse} from 'node:http';
import {openPhoneSession,phoneFilesSince,acceptPhoneFile,bytesFromDataUrl,touchPhoneSession,phoneDeliveryStatus} from '../../packages/phone/bridge.ts';
import {loopback} from './http.ts';
export function fileFallbackHttp(phoneOrigin:string,secure:boolean){
 const sessions=new Map<string,number>();
 return async(req:IncomingMessage,res:ServerResponse)=>{
  const reply=(body:unknown,status=200)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body));};
  try{
   const url=new URL(req.url??'/',`${secure?'https':'http'}://${req.headers.host}`),path=url.pathname;
   const owner=path==='/api/phone/session'||path==='/api/phone/events';
   if(owner&&!loopback(req.socket.remoteAddress))return reply({error:'local_physician_only'},403);
   if(req.method==='POST'&&req.headers.origin!==url.origin)return reply({error:'origin_denied'},403);
   let body:Record<string,unknown>={};
   if(req.method==='POST'){let raw='';for await(const chunk of req){raw+=chunk.toString();if(raw.length>11_000_000)return reply({error:'large'},413);}body=JSON.parse(raw||'{}');if(!body||typeof body!=='object'||Array.isArray(body))return reply({error:'empty'},400);}
   for(const [key,until] of sessions)if(until<Date.now())sessions.delete(key);
   if(path==='/api/phone/session'&&req.method==='POST'){
    if(sessions.size>=32)return reply({error:'capacity'},429);
    const session=openPhoneSession();sessions.set(session.token,Date.now()+20*60_000);
    return reply({...session,expiresAt:new Date(sessions.get(session.token)!).toISOString(),phoneOrigin,connectionHint:null});
   }
   const token=String(body.token??url.searchParams.get('token')??'');
   if(!sessions.has(token))return reply({error:'unknown'},404);
   if(path==='/api/phone/events'&&req.method==='GET'){
    const since=Number(url.searchParams.get('since')??0),files=phoneFilesSince(token,Number.isFinite(since)?since:0);
    if(!files)return reply({error:'unknown'},404);
    return reply({files:files.map(file=>({id:file.id,name:file.name,mimeType:file.mimeType,dataUrl:`data:${file.mimeType};base64,${Buffer.from(file.bytes).toString('base64')}`}))});
   }
   if(req.method!=='POST')return reply({error:'method'},405);
   if(path==='/api/phone/heartbeat')return reply({connected:touchPhoneSession(token)});
   if(path==='/api/phone/status'){const status=phoneDeliveryStatus(token,Number(body.id));return reply({status:status??'expired'},status===null||status==='unknown'?404:200);}
   if(path==='/api/phone/upload'){
    const decoded=bytesFromDataUrl(String(body.dataUrl??''));if(!decoded)return reply({error:'empty'},400);
    const result=acceptPhoneFile(token,{...decoded,name:String(body.name??''),requestId:String(body.requestId??'')});
    return reply(result,'error'in result?(result.error==='large'?413:400):200);
   }
   return reply({error:'not_found'},404);
  }catch{return reply({error:'request_failed'},400);}
 };
}
