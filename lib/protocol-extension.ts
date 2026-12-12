import {complete,type ModelResult} from './gateway.ts';
import {languageName,type Locale} from './locale.ts';
import {MODELS} from './cost.ts';
import {trainingModelContext} from './model-mode-context.ts';
import {noteModel,type NoteModel} from '../packages/protocol-extension/note.ts';
import {EXTENSION_FACTUALITY} from '../packages/protocol-extension/core.ts';
import {extensionCopy} from '../packages/protocol-extension/copy.ts';
import {extensionKind,type ExtensionKind} from '../packages/protocol-extension/catalog.ts';
import {extensionPrompt,parseExtension} from '../packages/protocol-extension/core.ts';
import type {ProtocolDocument} from '../packages/protocol/document.ts';
/** One OpenRouter call; Haiku by default, stronger models only by explicit selection. */
export async function generateExtendedProtocol(input:{kind:ExtensionKind;locale:Locale;source:string;format?:'note';model?:NoteModel},deps:{env?:Record<string,string|undefined>;fetch?:typeof fetch;signal?:AbortSignal}={}):Promise<{document:ProtocolDocument;usage:ModelResult}|null>{
 if(!extensionKind(input.kind)||typeof input.source!=='string'||!input.source.trim()||input.source.length>100000)return null;
 const model=input.model??'haiku';if(!noteModel(model))return null;
 const plain=input.format==='note',parse=(raw:string)=>{if(!plain)return parseExtension(raw,input.kind,input.locale,input.source);try{const value=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,''));if(typeof value.text!=='string'||!value.text.trim()||value.text.length>60000)return null;return [{id:'free-note',title:extensionCopy(input.locale,input.kind),text:value.text.trim(),sourceIds:[]}];}catch{return null;}};
 deps.signal?.throwIfAborted();const usage=await complete(deps.env??process.env,{model:MODELS[model],...(model==='haiku'?{reasoningEffort:'none' as const}:{}),maxTokens:6000,maxRequests:1,retryInvalidResponse:false,allowSchemaFallback:false,preferJsonObject:true,includeUsage:true,signal:deps.signal,messages:[{role:'system',content:plain?EXTENSION_FACTUALITY+'\nWrite one continuous, editable document in '+languageName(input.locale)+'. Document type: '+input.kind+'. Follow the visible template headings/order/style, including custom headings. When the supplied source says to strictly preserve structure, reproduce the template headings verbatim and in order. Do not add a document-type preface, status line, review disclaimer, administrative field, signature block or extra heading unless that block is already in the visible template. The interface already marks the result as an unsigned draft; do not insert that interface warning into the document. The template is not evidence; facts belong only to current physician notes/transcript. Preserve explicit physician-entered findings, decisions and uncertainty. Empty template lines and examples do not imply normality or consent. If a doctor explicitly inserted and edited a filled template into their current notes, preserve those supplied statements as an unsigned draft for review. Do not add diagnoses or management advice. Return JSON only: {"text":"complete document with headings and paragraphs"}.':extensionPrompt(input.kind,languageName(input.locale))},{role:'user',content:input.source}],validate:raw=>parse(raw)!==null},deps.fetch??fetch);
 if(!usage)return null;deps.signal?.throwIfAborted();const sections=parse(usage.text);if(!sections)return null;
 return {document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:input.locale,generationMode:'standalone',presentation:'formal',extensionKind:input.kind,extensionVersion:1,sourceSnapshot:input.source,model:usage.model,analysisMode:(deps.env??process.env).CONCILIUM_TRAINING_MODE==='1'||trainingModelContext()?'training':'clinical',sections},usage};
}
