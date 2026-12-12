/** Isolated LC1a host. No env/key copies, cloud media, external ICE, request/body logging or model API. */
import next from 'next';import {createServer as httpServer} from 'node:http';import {createServer as httpsServer} from 'node:https';import {readFileSync,existsSync} from 'node:fs';import {resolve} from 'node:path';
import {fileFallbackHttp} from '../lib/live-camera/file-fallback.ts';
import {LiveSessions} from '../lib/live-camera/session-store.ts';import {liveHttp,loopback} from '../lib/live-camera/http.ts';
const frames=process.env.LC_LOCAL_FRAMES==='1';
const port=Number(process.env.LC_PORT??3247),test=process.env.LC_TEST_HTTP==='1';
if(process.env.CONSILIUM_LC1A!=='1'||!Number.isInteger(port)||port!==3247)throw Error('Use the isolated dev:live-camera script and a separate port.');
if(existsSync(resolve('.env.local'))||existsSync(resolve('.env')))throw Error('LC1a test checkout must have no application env/key files.');
const phoneOrigin=process.env.LC_PHONE_ORIGIN??(test?`http://127.0.0.1:${port}`:'');
const publicUrl=new URL(phoneOrigin||'https://invalid');if(!test&&(publicUrl.protocol!=='https:'||!phoneOrigin))throw Error('Set LC_PHONE_ORIGIN to the trusted LAN HTTPS address.');
if(publicUrl.port!==String(port)||publicUrl.pathname!=='/'||publicUrl.search||publicUrl.hash||publicUrl.username||publicUrl.password)throw Error('LC_PHONE_ORIGIN must be a bare origin on LC_PORT.');
process.env.NEXT_PUBLIC_CONSILIUM_LC1A='1';process.env.NEXT_PUBLIC_LC_LOCAL_FRAMES=frames?'1':'0';process.env.NEXT_PUBLIC_LC_SYNTHETIC_TARGET=test?'1':'0';process.env.NEXT_TELEMETRY_DISABLED='1';
const tls=test?null:{key:readFileSync(process.env.LC_TLS_KEY??''),cert:readFileSync(process.env.LC_TLS_CERT??'')};
const store=new LiveSessions(),hosts=[`127.0.0.1:${port}`,`localhost:${port}`,`[::1]:${port}`,publicUrl.host],api=liveHttp(store,{hosts,phoneOrigin,secure:!test,synthetic:test,frames});
const fallback=fileFallbackHttp(phoneOrigin,!test);
const app=next({dev:true,dir:process.cwd(),hostname:'127.0.0.1',port});await app.prepare();const handle=app.getRequestHandler();
const handler=(req:import('node:http').IncomingMessage,res:import('node:http').ServerResponse)=>{
 let path:string;try{if(!req.url?.startsWith('/')||req.url.startsWith('//'))throw Error('invalid_path');path=new URL(req.url,phoneOrigin).pathname;}catch{res.writeHead(400);res.end('invalid_path');return;}res.setHeader('referrer-policy','no-referrer');res.setHeader('permissions-policy','camera=(self), microphone=(), display-capture=()');res.setHeader('cache-control','no-store');
 if(!hosts.includes(req.headers.host??'')){res.writeHead(403);res.end('host_denied');return;}
 if(path.startsWith('/lc-api/')){void api(req,res);return;}
 if(['/api/phone/session','/api/phone/events','/api/phone/upload','/api/phone/heartbeat','/api/phone/status'].includes(path)){void fallback(req,res);return;}
 if(path.startsWith('/api/')){res.writeHead(403,{'content-type':'application/json'});res.end('{"error":"lc1a_models_and_external_apis_disabled"}');return;}
 if(!loopback(req.socket.remoteAddress)&&path!=='/phone/send'&&path!=='/live-camera/phone'&&!path.startsWith('/_next/static/')&&path!=='/_next/webpack-hmr'&&path!=='/favicon.ico'){res.writeHead(403);res.end('phone_access_only');return;}
 void handle(req,res);
};
const server=tls?httpsServer(tls,handler):httpServer(handler);server.on('upgrade',(req,socket,head)=>{if(!hosts.includes(req.headers.host??'')||!(req.url??'').startsWith('/_next/webpack-hmr')){socket.destroy();return;}void app.getUpgradeHandler()(req,socket,head);});
const sweep=setInterval(()=>store.sweep(),1000);server.listen(port,test?'127.0.0.1':'0.0.0.0',()=>{console.log(`LC1a isolated ${test?'loopback synthetic':'HTTPS LAN'} test: ${test?phoneOrigin:`https://localhost:${port}`} · no model APIs. Phone origin: ${phoneOrigin}`);});
for(const signal of ['SIGINT','SIGTERM'] as const)process.on(signal,()=>{clearInterval(sweep);store.clear();server.close();void app.close().then(()=>process.exit(0));});
