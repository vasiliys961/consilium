import test from 'node:test';
import assert from 'node:assert/strict';
import {SPECIALIST_PROFILES} from './specialist-profiles.ts';
import {specialistPrompt} from './specialist-prompt.ts';
import {suggestClinicalDestination} from './copilot-clinical-routing.ts';
test('TCM prompt carries classical diagnostic inquiry without claiming a loaded corpus',()=>{
 const p=specialistPrompt(SPECIALIST_PROFILES.find(p=>p.id==='hua_tuo_master')!,'en','brief',false);
 for(const text of ['Suwen','Lingshu','Shang Han Lun','four examinations','tongue','pulse','NOT supplied full text','Never fabricate quotations','Write in English'])assert.ok(p.includes(text),text);
});
test('longevity prompt discusses frontier interventions without equating biomarkers with benefit',()=>{
 const p=specialistPrompt(SPECIALIST_PROFILES.find(p=>p.id==='longevai')!,'ru','detailed',false);
 for(const text of ['healthspan','BPC-157','Life Extension','senolytics','cell/animal','do not prove longer life','jurisdiction and date','ready-to-inject'])assert.ok(p.includes(text),text);
});
test('ENT is selectable, privacy-reviewed and locally routed without confusing generic content with ENT',()=>{
 const p=SPECIALIST_PROFILES.find(p=>p.id==='ent');assert.ok(p);
 assert.match(specialistPrompt(p,'en','brief',false),/sudden hearing loss/);
 for(const q of ['вопрос ЛОР врачу','ear pain and hearing loss','耳鼻喉咨询'])assert.equal(suggestClinicalDestination(q)?.specialty,'ent');
 assert.equal(suggestClinicalDestination('patient with fatigue')?.specialty,'universal');
});
test('scholarly lenses add reasoning rather than textbook access or impersonation',()=>{
 const p=specialistPrompt(SPECIALIST_PROFILES.find(p=>p.id==='neurology')!,'en','brief',false);
 assert.match(p,/Anne Osborn neuroradiology/);assert.match(p,/not as|Do not claim to be/);
});
