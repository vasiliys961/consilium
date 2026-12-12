import {persistRadiologyMaterials} from '../casebook.ts';import {readVaultCaseById} from '../local-vault.ts';import type {CapturedFrame} from './capture.ts';import type {CaseFile} from '../conductor.ts';
export async function liveFrameMaterial(frame:CapturedFrame):Promise<CaseFile>{
 const caseId=frame.caseId;
 if(!['phone-camera','synthetic-target'].includes(frame.source)||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(frame.caseId)||frame.transport&&!['webrtc','https-frames'].includes(frame.transport)||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(frame.image)||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(frame.id)||!Number.isFinite(Date.parse(frame.capturedAt))||frame.width<1||frame.height<1||frame.width>4096||frame.height>4096)throw Error('invalid_frame');
 const bytes=Uint8Array.from(atob(frame.image.split(',')[1]),c=>c.charCodeAt(0));if(bytes.length>16_000_000||bytes.length<24)throw Error('frame_size');const header=new DataView(bytes.buffer);if(header.getUint32(0)!==0x89504e47||header.getUint32(16)!==frame.width||header.getUint32(20)!==frame.height)throw Error('frame_dimensions');const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const material:CaseFile={name:'live-frame-'+frame.id+'.png',clientId:frame.id,sha256,bytes:bytes.length,image:frame.image,imageProfile:'auto',processingModule:'radiology',liveCapture:{transport:frame.transport??'webrtc',sourceEncoding:frame.transport==='https-frames'?'image/jpeg':'video',id:frame.id,caseId,capturedAt:frame.capturedAt,width:frame.width,height:frame.height,source:frame.source,quality:'video-frame-not-original-study'},intakeNote:`Кадр из видеопотока / Frame from a video stream. ${frame.width} × ${frame.height} px. ${frame.capturedAt}. Transport: ${frame.transport??'webrtc'}. Not an original diagnostic study; source/patient and quality require independent verification.`};
 return material;
}

export async function saveLiveFrame(caseId:string,frame:CapturedFrame){
 if(caseId!==frame.caseId)throw Error('wrong_case');
 const current=await readVaultCaseById(caseId);if(!current||!current.title.startsWith('SYNTHETIC')||current.deletedAt||current.status!=='active')throw Error('synthetic_case_required');
 return persistRadiologyMaterials(caseId,[await liveFrameMaterial(frame)]);
}
