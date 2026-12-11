import assert from 'node:assert/strict';
import test from 'node:test';
import {HUB_SERVICES,HF_SETUP_LINKS,recommendHubServices,deviceSteps,hubDeviceEnvironment,DEVICE_FAMILIES,recommendHubDevice} from './services.ts';
import {bindHubResult,parseHubTransfer,validateHubExternalResult,verifyHubExternalFiles,type HubExternalResult} from './external-result.ts';
import {workspaceRows,hubWorkspaceText} from './workspace-copy.ts';
function result():HubExternalResult{return {version:1,id:crypto.randomUUID(),caseId:null,serviceId:'amboss',title:'Synthetic outside-service result',text:'Fictional test, not patient data.',sourceUrl:'https://www.amboss.com/',createdAt:new Date().toISOString(),files:[]};}
test('service registry includes competing services, official setup routes and no pretend connected API',()=>{
 assert.ok(HUB_SERVICES.length>=14);assert.equal(new Set(HUB_SERVICES.map(s=>s.id)).size,HUB_SERVICES.length);
 for(const service of HUB_SERVICES){assert.equal(new URL(service.url).protocol,'https:');assert.equal(new URL(service.documentation).protocol,'https:');assert.ok(['external','partner','model-dependent'].includes(service.route));}
 assert.equal(new URL(HF_SETUP_LINKS.tokens).pathname,'/settings/tokens');
 assert.equal(recommendHubDevice('Хочу подключить спирометр'),'spirometry');assert.equal(recommendHubDevice('получить данные глюкозы'),'glucose');assert.equal(recommendHubDevice('Connect PACS'),'archive');
 assert.deepEqual(recommendHubServices('Хочу подключить AMBOSS'),['amboss']);assert.deepEqual(recommendHubServices('Doximity'),['doximity']);assert.ok(recommendHubServices('измерить объём на КТ').includes('totalsegmentator'));
});
test('all device families have a human setup route and feature detection is not a compatibility claim',()=>{
 assert.equal(DEVICE_FAMILIES.length,5);
 for(const id of DEVICE_FAMILIES){const steps=deviceSteps(id);assert.equal(steps[0],'identify');assert.equal(steps.at(-1),'return');assert.ok(steps.includes('receive'));}
 assert.ok(deviceSteps('archive').includes('clinicAccess'));assert.ok(deviceSteps('ecg').includes('component'));
 assert.deepEqual(hubDeviceEnvironment({isSecureContext:false,navigator:{serial:{},usb:{},mediaDevices:{}}}),{secure:false,serial:false,usb:false,camera:false});
 assert.equal(hubDeviceEnvironment({isSecureContext:true,navigator:{serial:{}}}).serial,true);
});
test('standalone work roundtrip keeps provenance and can only bind to the first explicitly chosen case',()=>{
 const draft=result();const parsed=parseHubTransfer(JSON.stringify(draft));assert.equal(parsed.caseId,null);
 const bound=bindHubResult(parsed,'case-a');assert.equal(bound.caseId,'case-a');assert.equal(bound.text,draft.text);
 assert.throws(()=>bindHubResult(bound,'case-b'),/hub_wrong_case/);
 assert.throws(()=>parseHubTransfer(JSON.stringify({...draft,sourceUrl:'https://example.test/?access_token=secret'})),/hub_invalid_source/);
 assert.throws(()=>validateHubExternalResult({...draft,text:'hf_abcdefghijklmno'}),/hub_secret/);
 assert.throws(()=>validateHubExternalResult({...draft,text:''}),/hub_empty_result/);
});
test('external original bytes, displayed images and text cannot disagree with recorded source hash',async()=>{
 const original='synthetic ECG data';const bytes=new TextEncoder().encode(original);const sha=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
 const draft=result();draft.files=[{name:'sample.txt',bytes:bytes.length,sha256:sha,binary:Buffer.from(bytes).toString('base64'),text:original}];
 await verifyHubExternalFiles(validateHubExternalResult(draft));
 await assert.rejects(()=>verifyHubExternalFiles({...draft,files:[{...draft.files[0],text:'invented facts'}]}),/hub_invalid_result/);
 await assert.rejects(()=>verifyHubExternalFiles({...draft,files:[{...draft.files[0],sha256:'0'.repeat(64)}]}),/hub_invalid_result/);
 assert.throws(()=>validateHubExternalResult({...draft,files:[{...draft.files[0],image:'https://untrusted.invalid/track'}]}),/hub_invalid_result/);
});
test('workspace labels cover all ten languages without Russian fallback',()=>{
 for(const [key,row] of Object.entries(workspaceRows)){assert.equal(row.length,10,key);for(let i=0;i<row.length;i++){assert.ok(row[i].trim(),key);if(i>0)assert.doesNotMatch(row[i],/\p{Script=Cyrillic}/u,key);}}
 assert.equal(hubWorkspaceText('unknown','services'),'Services and knowledge');
});

test('external ECG assessment is not confused with connecting a physical ECG device',()=>{
 assert.deepEqual(recommendHubServices('Хочу анализ ЭКГ по фото'),['pmcardio']);
 assert.equal(recommendHubDevice('Хочу анализ ЭКГ по фото'),null);
 assert.equal(recommendHubDevice('Подключить аппарат ЭКГ'),'ecg');
 assert.equal(recommendHubDevice('Подключить PMcardio'),null);
 assert.deepEqual(recommendHubServices('Оценить сыпь по фото'),['visualdx']);
 assert.ok(HUB_SERVICES.find(s=>s.id==='visualdx')?.integrationUrl?.startsWith('https://www.visualdx.com/'));
});
