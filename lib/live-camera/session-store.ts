import {frameStatus,type FrameStatus} from './frame-status.ts';
import {FRAME_MAX_BYTES,FRAME_INTERVAL_MS,FRAME_TTL_MS,jpegDimensions} from './frame-limits.ts';
import type {CameraTransport} from './transport.ts';
import {endReason} from './end-reason.ts';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
export const INVITE_MS=120_000,SESSION_MS=20*60_000,PEER_TIMEOUT_MS=10_000;
const token=()=>randomBytes(32).toString('base64url');const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
export class LiveError extends Error{code:string;status:number;reason?:string;constructor(code:string,status=400,reason?:string){super(code);this.code=code;this.status=status;this.reason=reason;}}
type Signal={seq:number;kind:'offer'|'answer'|'candidate';payload:unknown};
type FramePacket={bytes:Uint8Array;seq:number;at:number;fresh:boolean;width:number;height:number};
type Room={phoneStatus?:FrameStatus;transport:CameraTransport;frame?:FramePacket;frameTimer?:ReturnType<typeof setTimeout>;upload?:symbol;reading?:symbol;lastUpload?:number;lastRead?:number;frameSeq:number;sent?:{seq:number;expires:number;fresh:boolean};ack?:{seq:number;expires:number;fresh:boolean};id:string;owner:string;caseId:string;invite:string;claimBy:number;expires:number;phone?:string;captureAllowed:boolean;source:'phone-camera'|'synthetic-target';last:{owner:number;phone:number};signals:{owner:Signal[];phone:Signal[]};seq:number;captures:Map<string,{frameSequence?:number;expires:number;committed:boolean}>};
export class LiveSessions{
 private owners=new Map<string,number>();private rooms=new Map<string,Room>();private ended=new Map<string,{owner:string;phone?:string;reason:string;until:number}>();
 private end(r:Room,reason:string){if(r.frameTimer)clearTimeout(r.frameTimer);r.frame=undefined;r.sent=undefined;r.ack=undefined;this.rooms.delete(r.id);this.ended.set(r.id,{owner:r.owner,phone:r.phone,reason,until:this.now()+INVITE_MS});if(this.ended.size>64)this.ended.delete(this.ended.keys().next().value!);}
 private now:()=>number;constructor(now=()=>Date.now()){this.now=now;}
 owner(){this.sweep();if(this.owners.size>=32)throw new LiveError('capacity',429);const secret=token();this.owners.set(hash(secret),this.now()+SESSION_MS);return secret;}
 private auth(secret:string){const id=hash(secret);if((this.owners.get(id)??0)<=this.now())throw new LiveError('owner_required',401);return id;}
 create(secret:string,caseId:string,transport:CameraTransport='webrtc'){this.sweep();const owner=this.auth(secret);if(!['webrtc','https-frames'].includes(transport))throw new LiveError('transport_denied');if(!uuid(caseId))throw new LiveError('case_required');for(const r of this.rooms.values())if(r.owner===owner)this.end(r,'owner_superseded');if(this.rooms.size>=32)throw new LiveError('capacity',429);const invite=token(),now=this.now(),id=randomUUID();this.rooms.set(id,{transport,frameSeq:0,id,owner,caseId,invite:hash(invite),claimBy:now+INVITE_MS,expires:now+SESSION_MS,captureAllowed:false,source:'phone-camera',last:{owner:now,phone:now},signals:{owner:[],phone:[]},seq:0,captures:new Map()});return {id,invite,expiresAt:now+INVITE_MS,transport};}
 claim(invite:string,allowCapture:boolean,synthetic=false,expected?:CameraTransport){this.sweep();const room=[...this.rooms.values()].find(r=>r.invite===hash(invite));if(!room||room.phone||room.claimBy<=this.now())throw new LiveError('invite_unavailable',410);if(expected&&expected!==room.transport)throw new LiveError('transport_mismatch',409);const secret=token();room.invite='';room.phone=hash(secret);room.captureAllowed=allowCapture;room.source=synthetic?'synthetic-target':'phone-camera';room.last.phone=this.now();return {id:room.id,phoneToken:secret,transport:room.transport};}
 private room(id:string,secret:string,role:'owner'|'phone'){this.sweep();const r=this.rooms.get(id);if(!r){const ended=this.ended.get(id),authorized=ended&&(role==='owner'?ended.owner===this.auth(secret):ended.phone===hash(secret));throw new LiveError('session_ended',410,authorized?ended.reason:undefined);}if(role==='owner'?r.owner!==this.auth(secret):!r.phone||r.phone!==hash(secret))throw new LiveError('session_denied',403);return r;}
 poll(id:string,secret:string,role:'owner'|'phone',since:number,report?:unknown){const r=this.room(id,secret,role);const now=this.now();r.last[role]=now;if(role==='phone'&&report&&r.transport==='https-frames')r.phoneStatus=frameStatus(report);if(r.phone){r.expires=now+SESSION_MS;if(role==='owner')this.owners.set(r.owner,now+SESSION_MS);}return {...(r.transport==='https-frames'?{phoneStatus:r.phoneStatus,frameSequence:r.frameSeq}:{}),transport:r.transport,receiverReady:Boolean(r.ack&&r.ack.fresh&&r.ack.expires>now),claimed:Boolean(r.phone),captureAllowed:r.captureAllowed,source:r.source,signals:r.signals[role].filter(x=>x.seq>since),expiresAt:r.expires};}
 signal(id:string,secret:string,role:'owner'|'phone',kind:Signal['kind'],payload:unknown){const r=this.room(id,secret,role);if(r.transport!=='webrtc')throw new LiveError('transport_mismatch',409);if(!r.phone)throw new LiveError('phone_required',409);if(!['offer','answer','candidate'].includes(kind)||kind==='offer'&&role!=='owner'||kind==='answer'&&role!=='phone')throw new LiveError('signal_denied',403);const raw=JSON.stringify(payload);if(!raw||raw.length>(kind==='candidate'?3000:64_000))throw new LiveError('signal_size',413);if(kind==='candidate'&&payload!==null&&(typeof payload!=='object'||typeof (payload as {candidate?:unknown}).candidate!=='string'||!/ typ host(?: |$)/.test((payload as {candidate:string}).candidate)))throw new LiveError('host_candidates_only');if(kind!=='candidate'&&(!payload||typeof payload!=='object'||(payload as {type?:unknown}).type!==kind||typeof (payload as {sdp?:unknown}).sdp!=='string'))throw new LiveError('invalid_sdp');if(kind!=='candidate'&&String((payload as {sdp:string}).sdp).split(/\r?\n/).some(line=>line.startsWith('a=candidate:')&&!/ typ host(?: |$)/.test(line)))throw new LiveError('host_candidates_only');const target=role==='owner'?'phone':'owner';if(r.signals[target].length>=96)throw new LiveError('signal_capacity',429);r.signals[target].push({seq:++r.seq,kind,payload});r.last[role]=this.now();}
 consent(id:string,secret:string,allowed:boolean){const r=this.room(id,secret,'phone');r.captureAllowed=allowed;if(!allowed)r.captures.clear();}
 private mediaRoom(id:string,secret:string,role:'owner'|'phone'){const r=this.room(id,secret,role);if(r.transport!=='https-frames'||!r.phone)throw new LiveError('transport_mismatch',409);return r;}
 beginFrame(id:string,secret:string){
  const r=this.mediaRoom(id,secret,'phone'),now=this.now();
  if(r.upload)throw new LiveError('frame_busy',409);
  if(r.lastUpload!==undefined&&now-r.lastUpload<FRAME_INTERVAL_MS)throw new LiveError('frame_rate',429);
  const slot=Symbol();r.upload=slot;r.lastUpload=now;let done=false;
  return {
   commit:(bytes:Uint8Array,seq:number,fresh:boolean)=>{
    if(done||this.rooms.get(id)!==r||r.upload!==slot)throw new LiveError('session_ended',410);
    if(this.now()-now>=FRAME_TTL_MS)throw new LiveError('stale_frame',409);
    const dimensions=jpegDimensions(bytes);
    if(bytes.length>FRAME_MAX_BYTES)throw new LiveError('frame_size',413);
    if(!dimensions||!Number.isSafeInteger(seq)||seq<=r.frameSeq)throw new LiveError('invalid_frame');
    const at=this.now();r.frameSeq=seq;r.frame={bytes:new Uint8Array(bytes),seq,at,fresh,...dimensions};
    if(r.frameTimer)clearTimeout(r.frameTimer);
    r.frameTimer=setTimeout(()=>{if(r.frame?.seq===seq)r.frame=undefined;},FRAME_TTL_MS);r.frameTimer.unref?.();
    done=true;r.upload=undefined;return {seq};
   },
   cancel:()=>{done=true;if(r.upload===slot)r.upload=undefined;},
  };
 }
 beginFrameRead(id:string,secret:string,since:number){
  const r=this.mediaRoom(id,secret,'owner'),now=this.now();
  if(r.reading)throw new LiveError('frame_busy',409);
  if(r.lastRead!==undefined&&now-r.lastRead<FRAME_INTERVAL_MS)throw new LiveError('frame_rate',429);
  if(!Number.isSafeInteger(since)||since<0)throw new LiveError('invalid_sequence');
  r.lastRead=now;const slot=Symbol();r.reading=slot;
  if(r.frame&&now-r.frame.at>=FRAME_TTL_MS)r.frame=undefined;
  const frame=r.frame&&r.frame.seq>since?r.frame:null;
  if(frame)r.sent={seq:frame.seq,expires:frame.at+FRAME_TTL_MS,fresh:frame.fresh};
  return {frame,remaining:frame?FRAME_TTL_MS-(now-frame.at):0,release:()=>{if(r.reading===slot)r.reading=undefined;}};
 }
 acknowledgeFrame(id:string,secret:string,seq:number){const r=this.mediaRoom(id,secret,'owner');if(!r.sent||r.sent.seq!==seq||r.sent.expires<=this.now())throw new LiveError('stale_frame',409);r.ack={...r.sent};return {seq};}
 capture(id:string,secret:string,caseId:string,frameSequence?:number){
  const r=this.room(id,secret,'owner'),now=this.now();if(r.caseId!==caseId)throw new LiveError('wrong_case',403);
  if(!r.phone||!r.captureAllowed||now-r.last.phone>2000||r.transport==='https-frames'&&(!r.ack||!r.ack.fresh||r.ack.expires<=now||r.ack.seq!==frameSequence))throw new LiveError('capture_not_allowed',409);
  for(const [id,ticket] of r.captures)if(ticket.expires<=now)r.captures.delete(id);
  if(r.captures.size>=32)throw new LiveError('capture_capacity',429);const captureId=randomUUID(),sequence=r.transport==='https-frames'?r.ack!.seq:undefined;
  r.captures.set(captureId,{frameSequence:sequence,expires:now+INVITE_MS,committed:false});return {captureId,...(sequence===undefined?{}:{frameSequence:sequence})};
 }
 commit(id:string,secret:string,caseId:string,captureId:string,frameSequence?:number){
  const r=this.room(id,secret,'owner'),ticket=r.captures.get(captureId);if(r.caseId!==caseId)throw new LiveError('wrong_case',403);
  if(!r.captureAllowed||!ticket||ticket.expires<=this.now()||ticket.frameSequence!==frameSequence||this.now()-r.last.phone>2000)throw new LiveError('capture_not_allowed',409);
  ticket.committed=true;return {captureId,...(ticket.frameSequence===undefined?{}:{frameSequence:ticket.frameSequence})};
 }
 stop(id:string,secret:string,role:'owner'|'phone',reason:unknown='manual'){const r=this.room(id,secret,role);this.end(r,role+'_'+endReason(reason));}
 sweep(){const now=this.now();for(const [id,expiry] of this.owners)if(expiry<=now)this.owners.delete(id);for(const [id,event] of this.ended)if(event.until<=now)this.ended.delete(id);for(const r of this.rooms.values()){
  if(r.frame&&now-r.frame.at>=FRAME_TTL_MS)r.frame=undefined;
  if(r.expires<=now||!this.owners.has(r.owner))this.end(r,'expired');
  else if(!r.phone&&r.claimBy<=now)this.end(r,'invite_expired');
  else if(r.phone&&now-r.last.owner>PEER_TIMEOUT_MS)this.end(r,'owner_timeout');
  else if(r.phone&&now-r.last.phone>PEER_TIMEOUT_MS)this.end(r,'phone_timeout');
 }}
 clear(){for(const r of this.rooms.values())if(r.frameTimer)clearTimeout(r.frameTimer);this.rooms.clear();this.owners.clear();this.ended.clear();}
}
