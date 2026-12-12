import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(process.argv[2]??process.cwd());
const repo='Xenova/whisper-tiny';
const response=await fetch('https://huggingface.co/api/models/'+repo);if(!response.ok)throw Error('Cannot read public Whisper manifest');
const manifest=await response.json(),revision=manifest.sha;
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid revision');
const wanted=['config.json','generation_config.json','preprocessor_config.json','tokenizer.json','tokenizer_config.json','special_tokens_map.json','vocab.json','merges.txt','normalizer.json','added_tokens.json','onnx/encoder_model_quantized.onnx','onnx/decoder_model_merged_quantized.onnx'];
const available=new Set(manifest.siblings.map(s=>s.rfilename));
for(const file of wanted.filter(f=>available.has(f))){
 const dest=path.join(root,'public/models',repo,file);await fs.mkdir(path.dirname(dest),{recursive:true});
 try{if((await fs.stat(dest)).size>0)continue;}catch{}
 const res=await fetch(`https://huggingface.co/${repo}/resolve/${revision}/${file}`);if(!res.ok)throw Error(`Whisper asset ${file}: ${res.status}`);
 await fs.writeFile(dest+'.partial',Buffer.from(await res.arrayBuffer()));await fs.rename(dest+'.partial',dest);console.log('Installed',file);
}
const dist=path.join(process.cwd(),'node_modules/@xenova/transformers/dist');await fs.mkdir(path.join(root,'public/ort'),{recursive:true});
for(const file of (await fs.readdir(dist)).filter(f=>f.endsWith('.wasm')))await fs.copyFile(path.join(dist,file),path.join(root,'public/ort',file));
await fs.writeFile(path.join(root,'public/models',repo,'installation.json'),JSON.stringify({repo,revision}));
console.log('Local Whisper installed; no patient data or API keys used.');
