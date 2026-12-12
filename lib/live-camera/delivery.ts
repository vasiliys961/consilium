import type {CameraFileMetadata} from './file-metadata.ts';
import {rememberCameraFile} from './file-metadata.ts';
export type CameraDelivery={type:'consilium.camera.frames';token:string;id:string;rows:Array<{id:string;file:File;metadata:CameraFileMetadata}>};
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
/** Same-origin is insufficient alone: bind to the exact child Window and one receiver capability. */
export function cameraDelivery(event:{origin:string;source:unknown;data:unknown},child:unknown,token:string,origin:string):CameraDelivery|null{
 if(!child||event.source!==child||event.origin!==origin||!uuid(token))return null;
 const value=event.data as CameraDelivery;if(!value||value.type!=='consilium.camera.frames'||value.token!==token||!uuid(value.id)||!Array.isArray(value.rows)||!value.rows.length||value.rows.length>24)return null;
 let bytes=0;const ids=new Set<string>();
 for(const row of value.rows){if(!row||typeof row!=='object')return null;const p=row.metadata?.liveCapture;if(!uuid(row.id)||ids.has(row.id)||!(row.file instanceof File)||row.file.type!=='image/png'||row.file.size>16_000_000||!p||p.id!==row.id||!uuid(p.caseId)||!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<1||p.height<1||p.width>4096||p.height>4096||(typeof p.capturedAt!=='string'||p.capturedAt.length>64||!Number.isFinite(Date.parse(p.capturedAt)))||p.quality!=='video-frame-not-original-study'||!['phone-camera','synthetic-target'].includes(p.source)||!['webrtc','https-frames'].includes(p.transport??''))return null;bytes+=row.file.size;ids.add(row.id);}
 return bytes<=48*1024*1024?value:null;
}
export async function deliveryFile(row:CameraDelivery['rows'][number]){
 const bytes=new Uint8Array(await row.file.arrayBuffer()),p=row.metadata.liveCapture!,header=new DataView(bytes.buffer);
 if(bytes.length<24||header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||header.getUint32(12)!==0x49484452||header.getUint32(16)!==p.width||header.getUint32(20)!==p.height)throw Error('camera_frame_invalid');
 // Only the fixed provenance note crosses this adapter; no arbitrary message text becomes clinical context.
 const intakeNote=`Frame from a video stream. ${p.width} × ${p.height} px. ${p.capturedAt}. Not an original diagnostic study; independently verify source and image quality.`;
 return rememberCameraFile(row.file,{liveCapture:{id:p.id,caseId:p.caseId,width:p.width,height:p.height,capturedAt:p.capturedAt,source:p.source,quality:p.quality,transport:p.transport,sourceEncoding:p.transport==='https-frames'?'image/jpeg':'video'},intakeNote});
}
