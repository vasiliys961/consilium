import test,{afterEach} from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {encodeDataUrl} from '../packages/intake/raster.ts';
import {saveCameraFrame,readCameraTray,removeCameraFrame,prepareCameraModule,readCameraBatch,createCameraCase,saveCameraItemsToCase,CAMERA_TRAY_LIMIT} from './live-camera/tray.ts';
import {cameraFileMetadata} from './live-camera/file-metadata.ts';
import {cameraDelivery,deliveryFile} from './live-camera/delivery.ts';
import {readVaultDraftVersioned,writeVaultDraftVersioned,readVaultCaseById} from './local-vault.ts';
import {instrumentDraftKey} from './instrument-draft.ts';
import {newCase,persistCase} from './casebook.ts';
import {storeOriginal,restoreMaterial} from './material-routing.ts';
afterEach(async()=>{for(const item of await readCameraTray())await removeCameraFrame(item.id);});
const frame=(shade:number)=>({id:crypto.randomUUID(),caseId:crypto.randomUUID(),capturedAt:new Date().toISOString(),width:2,height:2,image:encodeDataUrl({width:2,height:2,kind:'png',data:new Uint8Array(16).fill(shade)}),source:'synthetic-target' as const,transport:'https-frames' as const});
test('standalone collection persists concurrent captures once, hands off selected frames without a case, and preserves edited module drafts',async()=>{
 const a=frame(50),b=frame(210);await Promise.all([saveCameraFrame(a),saveCameraFrame(a),saveCameraFrame(b)]);assert.equal((await readCameraTray()).length,2);
 const href=await prepareCameraModule([a.id],'ecg');assert.equal(new URL(href,'https://local.invalid').searchParams.has('case'),false);
 const key=instrumentDraftKey('ecg',new URL(href,'https://local.invalid').searchParams),draft=await readVaultDraftVersioned<any>(key);
 assert.equal(draft.value.files.length,1);assert.equal(draft.value.files[0].imageData,a.image);assert.equal(draft.value.files[0].liveCapture.id,a.id);assert.equal(draft.value.imageProfile,'ecg');assert.equal(draft.value.result,null);
 await writeVaultDraftVersioned(key,{...draft.value,editedDescription:'physician draft'},draft.revision);assert.equal(await prepareCameraModule([a.id],'ecg'),href);assert.equal((await readVaultDraftVersioned<any>(key)).value.editedDescription,'physician draft');
 for(const module of ['images','ultrasound','sonopus'] as const){const page=new URL(await prepareCameraModule([a.id,b.id],module),'https://local.invalid');const saved=(await readVaultDraftVersioned<any>(instrumentDraftKey(module,page.searchParams))).value;assert.equal(saved.files.length,2);assert.equal(saved.linkedCase,'');}
 const radiology=new URL(await prepareCameraModule([b.id],'radiology'),'https://local.invalid'),files=await readCameraBatch(radiology.searchParams.get('cameraBatch')!);assert.equal(files.length,1);assert.equal(cameraFileMetadata(files[0]).liveCapture?.id,b.id);const original=await storeOriginal(files[0]);assert.match(original.intakeNote??'',/Not an original diagnostic study/);const restored=await restoreMaterial(original);assert.equal(restored?.type,'image/png');assert.equal(cameraFileMetadata(restored!).liveCapture?.id,b.id);assert.deepEqual(new Uint8Array(await restored!.arrayBuffer()),new Uint8Array(await files[0].arrayBuffer()));
 await assert.rejects(prepareCameraModule([a.id],'foreign' as any));await assert.rejects(prepareCameraModule([crypto.randomUUID()],'ecg'));
 const [first,again]=await Promise.all([createCameraCase([a.id,b.id]),createCameraCase([a.id,b.id])]);assert.equal(first.id,again.id);assert.equal((await readVaultCaseById(first.id))?.files.length,2);
 const target=newCase();target.title='SYNTHETIC target';await persistCase(target);await saveCameraItemsToCase(target.id,[a.id]);await saveCameraItemsToCase(target.id,[a.id]);assert.equal((await readVaultCaseById(target.id))?.files.length,1);
 await persistCase({...target,status:'closed'});await assert.rejects(saveCameraItemsToCase(target.id,[b.id]));
 await removeCameraFrame(a.id);await removeCameraFrame(b.id);assert.equal((await readVaultCaseById(first.id))?.files.length,2);assert.equal((await readCameraTray()).length,0);assert.equal((await readCameraBatch(radiology.searchParams.get('cameraBatch')!))[0].name,files[0].name);
});
test('collection capacity refuses a new capture without silently deleting saved items',async()=>{
 const items=Array.from({length:CAMERA_TRAY_LIMIT},(_,i)=>frame(i));for(const item of items)await saveCameraFrame(item);await assert.rejects(saveCameraFrame(frame(100)),/camera_tray_full/);assert.equal((await readCameraTray()).length,CAMERA_TRAY_LIMIT);for(const item of items)await removeCameraFrame(item.id);
});
test('camera return requires exact child, origin, capability and bounded valid PNG provenance',async()=>{
 const a=frame(80);await saveCameraFrame(a);const page=new URL(await prepareCameraModule([a.id],'radiology'),'https://local.invalid'),file=(await readCameraBatch(page.searchParams.get('cameraBatch')!))[0],child={},token=crypto.randomUUID(),message={type:'consilium.camera.frames' as const,token,id:crypto.randomUUID(),rows:[{id:a.id,file,metadata:cameraFileMetadata(file)}]},event={origin:'https://local.invalid',source:child,data:message};
 assert.equal(cameraDelivery(event,child,token,event.origin),message);assert.equal(cameraDelivery({...event,origin:'https://foreign.invalid'},child,token,event.origin),null);assert.equal(cameraDelivery(event,{},token,event.origin),null);assert.equal(cameraDelivery(event,child,crypto.randomUUID(),event.origin),null);assert.equal(cameraDelivery({...event,data:{...message,rows:[null]}},child,token,event.origin),null);
 const received=await deliveryFile(message.rows[0]);assert.equal(cameraFileMetadata(received).liveCapture?.id,a.id);assert.match(cameraFileMetadata(received).intakeNote??'',/Not an original diagnostic study/);
 await assert.rejects(deliveryFile({...message.rows[0],file:new File([new Uint8Array(25)],'bad.png',{type:'image/png'})}));await removeCameraFrame(a.id);
});
