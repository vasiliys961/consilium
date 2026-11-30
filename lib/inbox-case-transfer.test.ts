import test from 'node:test';
import assert from 'node:assert/strict';
import {attachInboxFileToCase} from './inbox-case-transfer.ts';
import {newCase} from './casebook.ts';
const file={id:'inbox',name:'synthetic.txt',type:'text/plain',size:9,created:'2026-11-22',blob:new Blob(['synthetic'])};
test('inbox copy preserves newer target notes and does not replace the source or another case',async()=>{
 const c=newCase(),newer={...c,context:'updated during OCR',events:[{id:'note',at:c.created,kind:'note' as const,text:'keep'}]};let reads=0,saved:any;
 const got=await attachInboxFileToCase(c.id,file,{readCases:async()=>[++reads===1?c:newer],prepareFile:async()=>({name:file.name,sha256:'synthetic-hash',text:'synthetic'}),persistCase:async value=>{saved=value;}});
 assert.equal(got.context,newer.context);assert.deepEqual(saved.events,newer.events);assert.equal(saved.files.length,1);assert.equal((file as {deletedAt?:string}).deletedAt,undefined);
});
test('a closed or removed case after preparation is not written',async()=>{
 const c=newCase();let n=0,writes=0;
 await assert.rejects(()=>attachInboxFileToCase(c.id,file,{readCases:async()=>[++n===1?c:{...c,status:'closed'}],prepareFile:async()=>({name:file.name,text:'synthetic'}),persistCase:async()=>{writes++;}}));assert.equal(writes,0);
});
test('identical material is not duplicated',async()=>{
 const c={...newCase(),files:[{name:file.name,sha256:'same',text:'synthetic'}]};let writes=0;
 await attachInboxFileToCase(c.id,file,{readCases:async()=>[c],prepareFile:async()=>c.files[0],persistCase:async()=>{writes++;}});assert.equal(writes,0);
});
