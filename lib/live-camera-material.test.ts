import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';import {readFileSync} from 'node:fs';
import {saveLiveFrame} from './live-camera/material.ts';import {newCase,persistCase} from './casebook.ts';import {readVaultCaseById} from './local-vault.ts';import {encodeDataUrl} from '../packages/intake/raster.ts';import {LIVE_LANGS,liveCopy} from './live-camera/copy.ts';
test('LC1a selected frame persists once in the original synthetic case with exact capture provenance; wrong/closed cases refuse it',async()=>{
 const c=newCase();c.title='SYNTHETIC live capture';await persistCase(c);const other=newCase();other.title='SYNTHETIC different case';await persistCase(other);
 const image=encodeDataUrl({width:2,height:2,kind:'png',data:new Uint8Array(16).fill(255)});const frame={id:crypto.randomUUID(),caseId:c.id,capturedAt:new Date().toISOString(),width:2,height:2,image,source:'synthetic-target' as const};
 await assert.rejects(saveLiveFrame(other.id,frame));await Promise.all([saveLiveFrame(c.id,frame),saveLiveFrame(c.id,frame)]);const stored=await readVaultCaseById(c.id);assert.equal(stored?.files.length,1);assert.equal(stored?.files[0].liveCapture?.id,frame.id);assert.equal(stored?.files[0].liveCapture?.width,2);assert.equal(stored?.files[0].image,image);assert.match(stored?.files[0].intakeNote??'',/Frame from a video stream/);assert.equal((await readVaultCaseById(other.id))?.files.length,0);
 await persistCase({...stored!,status:'closed'});await assert.rejects(saveLiveFrame(c.id,frame));
});
test('LC1a ten-language controls have no Russian fallback outside RU; existing capture/transfer sources are untouched',()=>{
 assert.equal(LIVE_LANGS.length,10);for(const locale of LIVE_LANGS)for(const key of ['title','startNotice','needInvite','connectedNotice','streamConsent','captureConsent','motion','helpText','quality','stopped','tray','standalone','saveFrame','traySaved','trayEmpty','chooseFrame','destination','openTool','images','ultrasound','download','remove','returnFrames','delivered','trayError','trayFull','caseAdded','noAutoAnalysis'] as const){const text=liveCopy(locale)(key);assert.ok(text.length>0);if(locale!=='ru')assert.doesNotMatch(text,/[а-яё]/i);}
 const phone=readFileSync(new URL('../app/components/phone-import.tsx',import.meta.url),'utf8'),ultrasound=readFileSync(new URL('../app/components/ultrasound-capture.tsx',import.meta.url),'utf8');assert.doesNotMatch(phone,/live-camera/);assert.doesNotMatch(ultrasound,/live-camera/);
});

test('local HTTPS experiment retains actual encoding/transport provenance on the saved PNG',async()=>{
 const c=newCase();c.title='SYNTHETIC local frame provenance';await persistCase(c);
 const image=encodeDataUrl({width:2,height:2,kind:'png',data:new Uint8Array(16).fill(127)}),frame={id:crypto.randomUUID(),caseId:c.id,capturedAt:new Date().toISOString(),width:2,height:2,image,source:'synthetic-target' as const,transport:'https-frames' as const};
 await saveLiveFrame(c.id,frame);const saved=(await readVaultCaseById(c.id))!.files[0];assert.equal(saved.liveCapture?.transport,'https-frames');assert.equal(saved.liveCapture?.sourceEncoding,'image/jpeg');assert.match(saved.intakeNote??'',/Transport: https-frames/);
});
