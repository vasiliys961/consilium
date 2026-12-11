import test from 'node:test';
import assert from 'node:assert/strict';
import {caseAnalysisInput,newCase} from './casebook.ts';
import {preparePrivacy} from './privacy-prepare.ts';
import {analyzeCase} from './analyze-case.ts';
import {comprehendFrames} from '../packages/vision/comprehend.ts';
import {MODELS} from './cost.ts';
test('one reviewed case packet renders DICOM locally, reads it and retains findings in the clinical synthesis',async()=>{
 const bytes=synthetic({modality:'CT'}),record=newCase();record.context='SYNTHETIC ONLY: fever and cough, no real patient.';
 record.files=[{name:'synthetic-slice.dcm',sha256:'c'.repeat(64),binary:Buffer.from(bytes).toString('base64'),processingModule:'radiology'}];
 const input=caseAnalysisInput(record,false,true);
 const prepared=await preparePrivacy({text:input.text,files:input.files,locale:'en',analysisMode:'training',clinicalModel:'sonnet',task:'clinical',externalSearch:false},{readWords:async()=>[]});
 const frame=prepared.body.files?.[0];assert.ok(frame?.image);assert.equal(frame.imageProfile,'ct');assert.equal(frame.binary,undefined);assert.doesNotMatch(JSON.stringify(prepared.body),/IVANOV|synthetic-slice/);assert.match(frame.intakeNote??'',/Другие срезы/);
 const approved=await preparePrivacy(prepared.body,{finalize:true});
 const stages:string[]=[];let calls=0;
 const result=await analyzeCase(approved.body,{env:{OPENROUTER_API_KEY:'synthetic'},reviewed:true,readWords:async()=>[],fetch:async(_url,init)=>{
  calls++;const body=JSON.parse(String(init?.body));assert.equal(body.model,MODELS.haiku);
  const image=body.messages.some((message:any)=>Array.isArray(message.content)&&message.content.some((part:any)=>part.type==='image_url'));
  if(!image)assert.match(JSON.stringify(body.messages),/Synthetic test pattern/);
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(image?{seen:['Synthetic test pattern'],reading:'Synthetic test pattern, no clinical anatomy.',status:'read',limitations:['One frame only'],needsSecondOpinion:false,materialConflicts:[]}:{summary:'SYNTHETIC response: the frame is a test pattern and cannot establish pneumonia. Clinical symptoms still require assessment.',statements:[],report:{problem:'Synthetic educational case'}})}}],usage:{prompt_tokens:10,completion_tokens:10}});
 },onEvent:event=>{if(event.event==='stage.started')stages.push(String(event.stage));}});
 assert.equal(result.clinicalDraft,'generated');assert.equal(calls,2);assert.equal(result.visualReadings?.[0].status,'read');assert.ok(result.ledger.some(entry=>entry.modality==='radiology'&&entry.status==='read'));assert.match(result.draft.summary,/cannot establish/);
 const cached=input.visualEvidence(result.visualReadings);assert.equal(cached?.items?.length,1);
});
test('unsupported DICOM produces no cloud image instead of inventing a normal study',async()=>{
 const packet=await preparePrivacy({files:[{name:'unsupported.dcm',binary:Buffer.from(synthetic({syntax:'1.2.840.10008.1.2.4.90'})).toString('base64')}]},{readWords:async()=>[]});
 assert.equal(packet.body.files?.length,0);assert.equal(packet.excluded.length,1);
});
function synthetic(options: { syntax?: string; center?: number; width?: number; spacing?: string; modality?: string; frames?: number } = {}) {
  const parts: number[] = Array.from({ length: 128 }, () => 0);
  parts.push(...Buffer.from("DICM"));
  const add = (group: number, element: number, vr: string, payload: Buffer) => {
    const length = payload.length + (payload.length % 2);
    const long = vr === "OW" || vr === "UI" && false;
    const head = Buffer.alloc(long ? 12 : 8);
    head.writeUInt16LE(group, 0);
    head.writeUInt16LE(element, 2);
    head.write(vr, 4, "ascii");
    if (long) head.writeUInt32LE(length, 8);
    else head.writeUInt16LE(length, 6);
    parts.push(...head, ...payload, ...(length > payload.length ? [0] : []));
  };
  const us = (value: number) => {
    const bytes = Buffer.alloc(2);
    bytes.writeUInt16LE(value);
    return bytes;
  };
  add(0x0002, 0x0010, "UI", Buffer.from(options.syntax ?? "1.2.840.10008.1.2.1"));
  add(0x0010, 0x0010, "PN", Buffer.from("IVANOV"));
  if (options.modality) add(0x0008, 0x0060, "CS", Buffer.from(options.modality));
  add(0x0028, 0x0002, "US", us(1));
  add(0x0028, 0x0004, "CS", Buffer.from("MONOCHROME2"));
  if (options.spacing) add(0x0028, 0x0030, "DS", Buffer.from(options.spacing));
  if (options.center !== undefined) add(0x0028, 0x1050, "DS", Buffer.from(String(options.center)));
  if (options.width !== undefined) add(0x0028, 0x1051, "DS", Buffer.from(String(options.width)));
  add(0x0028, 0x0010, "US", us(2));
  add(0x0028, 0x0011, "US", us(2));
  add(0x0028, 0x0100, "US", us(16));
  add(0x0028, 0x0101, "US", us(12));
  add(0x0028, 0x0103, "US", us(0));
  if (options.frames) add(0x0028, 0x0008, "IS", Buffer.from(String(options.frames)));
  const pixels = Buffer.alloc(8);
  [0, 1024, 2048, 4095].forEach((value, index) => pixels.writeUInt16LE(value, index * 2));
  add(0x7fe0, 0x0010, "OW", pixels);
  return Uint8Array.from(parts);
}

test('malformed image output causes one request and an explicit failure, without a hidden paid retry',async()=>{
 let calls=0;const result=await comprehendFrames({OPENROUTER_API_KEY:'synthetic'},{note:'SYNTHETIC ONLY',locale:'en',frames:[{name:'ct.png',image:'data:image/png;base64,AAAA',modality:'radiology',imageProfile:'ct'}]},async()=>{calls++;return Response.json({choices:[{finish_reason:'stop',message:{content:'Not a validated image account'}}]});});
 assert.equal(calls,1);assert.equal(result?.accounts.length,0);assert.equal(result?.failures[0].reason,'invalid_response');
});
