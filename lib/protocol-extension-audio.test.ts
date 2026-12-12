import test from 'node:test';import assert from 'node:assert/strict';
import {approveProtocolAudio,transcribeProtocolAudio} from './protocol-extension-audio.ts';
function request(bytes='SYNTHETIC AUDIO',consent=true,token?:string,origin='http://127.0.0.1:3257',signal?:AbortSignal){const form=new FormData();form.append('file',new File([bytes],'synthetic.wav',{type:'audio/wav'}));form.append('language','en');if(consent)form.append('consent','yes');return new Request(origin+'/api/protocol/extended/audio',{method:'POST',headers:{origin,...(token?{'x-concilium-privacy-audio':token}:{})},body:form,signal});}
test('audio approval requires explicit same-origin consent and binds exact bytes; transcription stays separate',async()=>{
 const previous=process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW;process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW='1';
 try{
  assert.equal((await approveProtocolAudio(request('SYNTHETIC',false))).status,428);assert.equal((await approveProtocolAudio(request('SYNTHETIC',true,undefined,'https://external.invalid'))).status,403);
  const approval=await approveProtocolAudio(request());assert.equal(approval.status,200);const {token}=await approval.json();let calls=0;
  const stt=async(_audio:ArrayBuffer,_mime:string,_locale?:string,_signal?:AbortSignal)=>{calls++;return {text:'SYNTHETIC transcription fixture; no provider call',duration:1,model:'existing-stt-fixture',speakerLabels:false};};
  assert.equal((await transcribeProtocolAudio(request(),stt)).status,428);assert.equal(calls,0);
  assert.equal((await transcribeProtocolAudio(request('DIFFERENT AUDIO',true,token),stt)).status,428);assert.equal(calls,0);
  const response=await transcribeProtocolAudio(request('SYNTHETIC AUDIO',true,token),stt);assert.equal(response.status,200);assert.equal((await response.json()).speakerAssignment,'unverified');assert.equal(calls,1);
  const abort=new AbortController();abort.abort();const cancelled=await transcribeProtocolAudio(request('SYNTHETIC AUDIO',true,token,'http://127.0.0.1:3257',abort.signal),stt);assert.equal(cancelled.status,499);assert.equal(calls,1);
 }finally{if(previous===undefined)delete process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW;else process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW=previous;}
});
