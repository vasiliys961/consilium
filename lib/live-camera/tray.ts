import {readVaultCaseById} from '../local-vault.ts';
import {newCase,persistNewCameraCase,persistCameraMaterials} from '../casebook.ts';
import {readVaultDraftVersioned,writeVaultDraftVersioned} from '../local-vault.ts';
import {instrumentDraftKey} from '../instrument-draft.ts';
import {liveFrameMaterial} from './material.ts';
import {rememberCameraFile} from './file-metadata.ts';
import type {CapturedFrame} from './capture.ts';
export const CAMERA_TRAY_KEY='camera:captures:v1',CAMERA_TRAY_LIMIT=24,CAMERA_TRAY_BYTES=48*1024*1024;
export type CameraItem=CapturedFrame&{bytes:number;sha256:string};
type Tray={version:1;items:CameraItem[]};
export const CAMERA_MODULES=['ecg','images','ultrasound','sonopus','radiology'] as const;
export type CameraModule=typeof CAMERA_MODULES[number];
export const cameraModule=(value:unknown):value is CameraModule=>CAMERA_MODULES.includes(value as CameraModule);
export async function readCameraTray(){const {value}=await readVaultDraftVersioned<Tray>(CAMERA_TRAY_KEY);if(!value)return [];if(value.version!==1||!Array.isArray(value.items))throw Error('camera_tray_invalid');return value.items;}
async function update(change:(items:CameraItem[])=>CameraItem[]){
 for(let attempt=0;attempt<6;attempt++){
  const {value,revision}=await readVaultDraftVersioned<Tray>(CAMERA_TRAY_KEY);
  if(value&&(value.version!==1||!Array.isArray(value.items)))throw Error('camera_tray_invalid');
  const items=change(value?.items??[]);
  if(items.length>CAMERA_TRAY_LIMIT||items.reduce((sum,item)=>sum+item.bytes,0)>CAMERA_TRAY_BYTES)throw Error('camera_tray_full');
  try{await writeVaultDraftVersioned(CAMERA_TRAY_KEY,{version:1,items},revision);return items;}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab')throw error;}
 }
 throw Error('camera_tray_busy');
}
export async function saveCameraFrame(frame:CapturedFrame){const material=await liveFrameMaterial(frame);return update(items=>items.some(item=>item.id===frame.id)?items:[...items,{...frame,bytes:material.bytes!,sha256:material.sha256!}]);}
export async function removeCameraFrame(id:string){return update(items=>items.filter(item=>item.id!==id));}
export async function cameraItems(ids:string[]){if(!ids.length||ids.length>CAMERA_TRAY_LIMIT||new Set(ids).size!==ids.length)throw Error('camera_selection_invalid');const items=await readCameraTray();return ids.map(id=>{const item=items.find(item=>item.id===id);if(!item)throw Error('camera_selection_changed');return item;});}
export async function cameraItemFile(item:CameraItem){const material=await liveFrameMaterial(item);const bytes=Uint8Array.from(atob(item.image.split(',')[1]),c=>c.charCodeAt(0));return rememberCameraFile(new File([bytes],material.name,{type:'image/png'}),{liveCapture:material.liveCapture,intakeNote:material.intakeNote});}
async function selectionId(ids:string[],module:CameraModule){const bytes=new TextEncoder().encode(JSON.stringify([module,...ids]));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32);}
/** A separate, idempotent draft never replaces an existing instrument's work and never runs analysis. */
export async function prepareCameraModule(ids:string[],module:CameraModule){
 if(!cameraModule(module))throw Error('camera_module_invalid');const items=await cameraItems(ids),id=await selectionId(ids,module),query=new URLSearchParams({handoff:'camera-'+id});
 if(module==='radiology'){
  const key='camera:batch:'+id,existing=await readVaultDraftVersioned<{items:CameraItem[]}>(key);if(!Array.isArray(existing.value?.items))await writeVaultDraftVersioned(key,{items},existing.revision);
  return '/radiology?cameraBatch='+id;
 }
 const key=instrumentDraftKey(module,query),existing=await readVaultDraftVersioned(key);if(existing.value)return '/'+module+'?'+query;
 const profile=module==='ecg'?'ecg':module==='ultrasound'||module==='sonopus'?'ultrasound':'auto';
 const files=await Promise.all(items.map(async item=>{const material=await liveFrameMaterial(item);return {id:item.id,name:material.name,bytes:material.bytes,sha256:material.sha256,url:'',image:true,imageData:item.image,originalBinary:item.image.split(',')[1],originalMime:'image/png',liveCapture:material.liveCapture,intakeNote:material.intakeNote,text:material.intakeNote,binary:null,pdf:false,video:false,audio:false,frames:undefined,dicomWindow:null,dicomClosed:false,photoClosed:null,tiffExtra:false,series:null,loop:null,spacing:null,plane:null,clip:null,voice:null};}));
 await writeVaultDraftVersioned(key,{files,note:'',result:null,editedDescription:'',runId:crypto.randomUUID(),linkedCase:'',selectedId:files[0].id,masks:{},imageMeasurements:{},imageProfile:profile,originSources:[]},existing.revision);
 return '/'+module+'?'+query;
}
export async function readCameraBatch(id:string){if(!/^[a-f0-9]{32}$/.test(id))throw Error('camera_selection_invalid');const {value}=await readVaultDraftVersioned<{items:CameraItem[]}>('camera:batch:'+id);if(!value||!Array.isArray(value.items)||!value.items.length||value.items.length>CAMERA_TRAY_LIMIT||value.items.reduce((sum,item)=>sum+item.bytes,0)>CAMERA_TRAY_BYTES)throw Error('camera_selection_changed');return Promise.all(value.items.map(cameraItemFile));}

export async function saveCameraItemsToCase(caseId:string,ids:string[]){
 const target=await readVaultCaseById(caseId);if(!target||!target.title.startsWith('SYNTHETIC')||target.status!=='active'||target.deletedAt)throw Error('synthetic_case_required');
 const materials=await Promise.all((await cameraItems(ids)).map(async item=>{const {processingModule,...material}=await liveFrameMaterial(item);return material;}));
 await persistCameraMaterials(caseId,materials);
}

export async function createCameraCase(ids:string[]){
 const items=await cameraItems(ids),key='camera:case:'+await selectionId(ids,'images');let reservation=await readVaultDraftVersioned<{id:string}>(key);
 if(!reservation.value){const id=crypto.randomUUID();try{await writeVaultDraftVersioned(key,{id},reservation.revision);reservation={value:{id},revision:undefined};}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab')throw error;reservation=await readVaultDraftVersioned<{id:string}>(key);}}
 if(!reservation.value)throw Error('camera_tray_busy');const existing=await readVaultCaseById(reservation.value.id);if(existing){if(existing.status!=='active'||existing.deletedAt)throw Error('case_not_active');return existing;}
 const value=newCase();value.id=reservation.value.id;value.title='SYNTHETIC · Camera snapshots';value.context='SYNTHETIC SOFTWARE TEST ONLY. No clinical interpretation.';value.files=await Promise.all(items.map(async item=>{const {processingModule,...material}=await liveFrameMaterial(item);return material;}));return persistNewCameraCase(value);
}
