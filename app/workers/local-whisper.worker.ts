import {audioHasSignal} from '@/lib/local-dictation';
import {env,pipeline} from '@xenova/transformers';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/models/';
env.backends.onnx.wasm.wasmPaths='/ort/';env.backends.onnx.wasm.numThreads=1;
type Recognizer=(samples:Float32Array,options:Record<string,unknown>)=>Promise<{text:string}>;
let recognizer:Promise<Recognizer>|undefined;
self.onmessage=async(event:MessageEvent<{samples:Float32Array;language:string}>)=>{
 try{
  if(!(event.data.samples instanceof Float32Array)||event.data.samples.length>16000*60)throw Error('Invalid audio');
  if(!audioHasSignal(event.data.samples)){self.postMessage({type:'result',text:''});return;}
  self.postMessage({type:'loading'});
  recognizer??=pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{quantized:true}).then(p=>p as unknown as Recognizer);
  const transcribe=await recognizer;self.postMessage({type:'transcribing'});
  const result=await transcribe(event.data.samples,{language:event.data.language.split('-')[0],task:'transcribe',chunk_length_s:20,stride_length_s:4,max_new_tokens:128});
  self.postMessage({type:'result',text:result.text});
 }catch{recognizer=undefined;self.postMessage({type:'error'});}
};
