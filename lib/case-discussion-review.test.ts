import test from 'node:test';import assert from 'node:assert/strict';
import {requestAnalysis} from './analysis-stream.ts';
import {discussionTextNeedsReview} from './case-discussion-review.ts';
import {prepareDiscussionBody} from './case-discussion-prepare.ts';
import {signPrivacy} from './privacy-ticket.ts';
import {conduct,type ConductInput} from './conductor.ts';
import type {ReviewRequest} from './privacy-client.ts';
const input=(delta:string):ConductInput=>({execution:'discussion',caseId:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',text:delta+'\n\nEXACT APPROVED HISTORY — no originals.',files:[],referenceFiles:[{name:'saved.txt',text:'SYNTHETIC retained excerpt'}],externalSearch:false,consilium:false,secondOpinion:false,task:'interpret',locale:'en'});
function reviewWindow(action:(value:ReviewRequest)=>void){const old=Object.getOwnPropertyDescriptor(globalThis,'window');Object.defineProperty(globalThis,'window',{configurable:true,value:{dispatchEvent(event:CustomEvent<ReviewRequest>){event.preventDefault();action(event.detail);}}});return()=>{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');};}
test('new-text detection preserves doses and negations; identifiers or a calendar date require only delta review',()=>{
 assert.equal(discussionTextNeedsReview('No penicillin allergy. Dose 50 mg. BP 120/80.'),false);
 for(const value of ['Patient name: John Smith; symptoms unchanged.','Call +1 (212) 555-0199','DOB: 1980-01-01'])assert.equal(discussionTextNeedsReview(value),true);
});
test('cancel new-identifier review exposes only the new text and makes zero preparation, analysis or provider calls',async()=>{
 const delta='NEW PHYSICIAN QUESTION: Patient name: John Smith; clarify symptoms.';let dialogs=0,calls=0;
 const restore=reviewWindow(value=>{dialogs++;assert.equal(value.purpose,'case-discussion-delta');assert.equal(value.body.text,delta);assert.equal(value.body.files?.length,0);assert.equal(value.body.referenceFiles?.length,0);assert.doesNotMatch(JSON.stringify(value.body),/EXACT APPROVED HISTORY|retained excerpt/);value.reject(Error('Synthetic Cancel'));});
 try{await assert.rejects(requestAnalysis(input(delta),{discussionText:delta,fetch:async()=>{calls++;throw Error('must not send');}}),/Synthetic Cancel/);assert.equal(dialogs,1);assert.equal(calls,0);}finally{restore();}
});
test('manual delta correction is preserved exactly in the signed full text and saved copy without restoring removed identifiers',async()=>{
 const delta='NEW PHYSICIAN QUESTION: Patient name: John Smith; Ann Arbor stage II. No allergy.';
 const corrected='NEW PHYSICIAN QUESTION: Ann Arbor stage II. No allergy.';let saved='',requests=0;
 const restore=reviewWindow(value=>{const approved={...value.body,text:corrected};value.resolve({...approved,privacy:{consent:true,token:signPrivacy(approved)}});});
 try{const result=await requestAnalysis(input(delta),{discussionText:delta,onApprovedText:text=>{saved=text;},fetch:async(path,init)=>{requests++;const payload=JSON.parse(String(init?.body));
 if(path==='/api/privacy/prepare'){const body=await prepareDiscussionBody(payload.body,payload.approvedDelta);assert.ok(body.text?.startsWith(corrected));return Response.json({body,token:'synthetic-final-ticket'});}
 assert.equal(path,'/api/v1/cases');assert.ok(payload.text.startsWith(corrected));assert.match(payload.text,/EXACT APPROVED HISTORY/);assert.doesNotMatch(payload.text,/John Smith/);return Response.json({...conduct({text:'SYNTHETIC response'}),clinicalDraft:'generated'});
 }});assert.equal(result.clinicalDraft,'generated');assert.equal(requests,2);assert.ok(JSON.parse(JSON.stringify({approvedText:saved})).approvedText.startsWith(corrected));assert.doesNotMatch(saved,/John Smith/);}finally{restore();}
});
test('delta approval rejects forged signatures, mismatched text and file-bearing approval',async()=>{
 const body=input('NEW PHYSICIAN QUESTION: safe correction');const delta={text:'NEW PHYSICIAN QUESTION: safe correction',externalSearch:false};
 await assert.rejects(prepareDiscussionBody(body,{...delta,privacy:{consent:true,token:'forged'}}));
 await assert.rejects(prepareDiscussionBody(body,{...delta,text:'different',privacy:{consent:true,token:signPrivacy({...delta,text:'different'})}}));
 const files={...delta,files:[{name:'x.png',image:'secret'}]};await assert.rejects(prepareDiscussionBody(body,{...files,privacy:{consent:true,token:signPrivacy(files)}}));
});
