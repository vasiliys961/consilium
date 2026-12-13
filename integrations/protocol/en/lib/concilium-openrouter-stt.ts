import {STANDARD_STT,MEDICAL_STT,STT_MODELS,sttModel,medicalTerms,type SttModel} from './concilium-stt-catalog.ts';
export const AMBIENT_PRIMARY_STT=STANDARD_STT;
/** Kept as a compatibility name only. Medical is selected explicitly, never used as a fallback. */
export const AMBIENT_FALLBACK_STT=MEDICAL_STT;
export const AMBIENT_STT_MODELS=STT_MODELS;
export type AmbientSttModel=SttModel;
export interface AmbientSttResult{text:string;duration:number;costUsd?:number;model:string;speakerLabels:boolean;generationId?:string;}
function audioFormat(mime:string){const map:Record<string,string>={'audio/webm':'webm','audio/ogg':'ogg','audio/opus':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/m4a':'m4a','audio/mpeg':'mp3','audio/mp3':'mp3','audio/flac':'flac','audio/x-flac':'flac','audio/aac':'aac'};const value=map[mime.split(';')[0].trim().toLowerCase()];if(!value)throw Error('Unsupported audio format');return value;}
function speakerText(response:any){const segments=Array.isArray(response?.segments)?response.segments:Array.isArray(response?.utterances)?response.utterances:[];if(segments.some((segment:any)=>segment?.speaker!==undefined||segment?.speaker_id!==undefined)){const lines=segments.map((segment:any)=>{const text=String(segment?.text??'').trim(),id=segment?.speaker??segment?.speaker_id;return text?(id===undefined?text:`Speaker ${String(id).slice(0,16)}: ${text}`):'';}).filter(Boolean);if(lines.length)return {text:lines.join('\n'),speakerLabels:true};}return {text:typeof response?.text==='string'?response.text.trim():'',speakerLabels:false};}
export function ambientModelSelection(env:Record<string,string|undefined>=process.env):AmbientSttModel[]{return [sttModel(env.CONCILIUM_AMBIENT_STT_MODEL)];}
/** Exactly one request to the chosen model. No automatic retry, fallback or invented cost. */
export async function transcribeAmbientOpenRouter(audio:ArrayBuffer,mime:string,language?:string,signal?:AbortSignal,selected?:unknown,deps:{env?:Record<string,string|undefined>;fetch?:typeof fetch;diarize?:boolean}={}):Promise<AmbientSttResult>{
 signal?.throwIfAborted();const env=deps.env??process.env,key=env.OPENROUTER_API_KEY?.trim();if(!key)throw Error('OPENROUTER_API_KEY is not configured');
 if(!audio.byteLength||audio.byteLength>24*1024*1024)throw Error('Audio must be 1 byte to 24 MB');const format=audioFormat(mime),lang=language?.trim().toLowerCase()||undefined;if(lang&&!/^[a-z]{2}$/.test(lang))throw Error('Invalid transcription language');
 const model=selected===undefined?ambientModelSelection(env)[0]:sttModel(selected),isMai=model===STANDARD_STT;
 const body={model,input_audio:{data:Buffer.from(audio).toString('base64'),format},...(lang?{language:lang}:{}),response_format:'verbose_json',...(isMai?{keyterms:medicalTerms(lang),provider:{options:{azure:{diarization:{enabled:deps.diarize??true},enhancedMode:{modelOptions:{transcribeStyle:'verbatim'}}}}}}:deps.diarize?{diarize:true}:{})};
 let response:Response;try{response=await (deps.fetch??fetch)('https://openrouter.ai/api/v1/audio/transcriptions',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(65000)]):AbortSignal.timeout(65000)});}catch{signal?.throwIfAborted();throw Error('OpenRouter transcription connection failed; retry manually to avoid duplicate billing.');}
 if(!response.ok)throw Error(`OpenRouter STT failed (HTTP ${response.status}) for ${model}; no automatic retry.`);
 const data=await response.json(),transcript=speakerText(data);if(!transcript.text||transcript.text.length>100000)throw Error('OpenRouter returned an empty or invalid transcript; review the recording before retrying.');
 const duration=Number(data?.usage?.seconds??data?.duration??0),raw=data?.usage?.cost,cost=typeof raw==='number'?raw:typeof raw==='string'&&raw.trim()?Number(raw):NaN,generationId=response.headers.get('x-generation-id');
 return {...transcript,duration:Number.isFinite(duration)&&duration>0?duration:0,...(Number.isFinite(cost)&&cost>=0?{costUsd:cost}:{}),model,...(generationId?{generationId}:{})};
}
