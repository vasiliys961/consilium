import test from 'node:test';import assert from 'node:assert/strict';
import {localReviewFiles,reviewLocalName} from './privacy-local-labels.ts';
import {preparePrivacy} from './privacy-prepare.ts';
test('local filenames remain resolvable after preparation and removal while exact outgoing copies contain no local labels',async()=>{
 const input={files:[{name:'SYNTHETIC PRIVATE FILE NAME.txt',text:'Sodium 140 mmol/L.'},{name:'SYNTHETIC EXCLUDED PRIVATE.bin',binary:'AA=='}]};
 const local=localReviewFiles(input);assert.equal(input.files[0].hasOwnProperty('clientId'),false);
 const prepared=await preparePrivacy(local.body);
 assert.equal(reviewLocalName(local.names,prepared.body.files![0]),input.files[0].name);
 assert.equal(reviewLocalName(local.names,{name:prepared.excluded[0]}),input.files[1].name);
 const approved=await preparePrivacy(prepared.body,{finalize:true});
 const outgoing=JSON.stringify(approved.body);assert.doesNotMatch(outgoing,/PRIVATE|localNotices|localNames/);assert.match(outgoing,/140 mmol/);
});


test('physician references to a local filename resolve to the exact outgoing copy before masking',async()=>{
 const local=localReviewFiles({text:'Review John-Smith-study.txt separately; prior result retained.',files:[{name:'John-Smith-study.txt',text:'SYNTHETIC note: no new patient facts.'}]});
 const prepared=await preparePrivacy(local.body);const sent=prepared.body.files![0];assert.ok(prepared.body.text?.includes(sent.name));assert.doesNotMatch(JSON.stringify(prepared.body),/John-Smith|attachment-1/);
 const approved=await preparePrivacy(prepared.body,{finalize:true});assert.equal(approved.body.text,prepared.body.text);
});
