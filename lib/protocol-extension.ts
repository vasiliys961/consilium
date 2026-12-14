import {plainNoteText,emptyNoteFields,emptyInitialNoteFields} from '../packages/protocol-extension/note-text-format.ts';
import {physicianRole,noteSettingCountry} from '../packages/protocol-extension/physician-context.ts';
import {complete,type ModelResult,type ModelFailure} from './gateway.ts';
import {languageName,type Locale} from './locale.ts';
import {MODELS} from './cost.ts';
import {trainingModelContext} from './model-mode-context.ts';
import {noteModel,type NoteModel} from '../packages/protocol-extension/note.ts';
import {INITIAL_NOTE_SOURCE,INITIAL_NOTE_RULES} from '../packages/protocol-extension/initial-note-source.ts';
import {NOTE_DOCUMENT_RULES} from '../packages/protocol-extension/note-rules.ts';
import {extensionCopy} from '../packages/protocol-extension/copy.ts';
import {extensionKind,type ExtensionKind} from '../packages/protocol-extension/catalog.ts';
import {extensionPrompt,parseExtension} from '../packages/protocol-extension/core.ts';
import type {ProtocolDocument} from '../packages/protocol/document.ts';
/** One OpenRouter call; Haiku by default, stronger models only by explicit selection. */
export async function generateExtendedProtocol(input:{kind:ExtensionKind;locale:Locale;source:string;format?:'note';model?:NoteModel},deps:{env?:Record<string,string|undefined>;fetch?:typeof fetch;signal?:AbortSignal;onFailure?:(reason:ModelFailure)=>void}={}):Promise<{document:ProtocolDocument;usage:ModelResult}|null>{
 if(!extensionKind(input.kind)||typeof input.source!=='string'||!input.source.trim()||input.source.length>100000)return null;
 const model=input.model??'haiku';if(!noteModel(model))return null;
 const initial=input.kind==='initial'&&input.source.includes(INITIAL_NOTE_SOURCE)&&!input.source.includes('[FINAL EDITORIAL REVISION]');
 const plain=input.format==='note',parse=(raw:string)=>{if(!plain)return parseExtension(raw,input.kind,input.locale,input.source);try{const value=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/,'').replace(/\s*```$/,''));if(typeof value.text!=='string'||!value.text.trim()||value.text.length>60000)return null;const text=(initial?emptyInitialNoteFields:emptyNoteFields)(plainNoteText(value.text)).trim();if(!text)return null;return [{id:'free-note',title:extensionCopy(input.locale,input.kind),text,sourceIds:[]}];}catch{return null;}};
 deps.signal?.throwIfAborted();const usage=await complete(deps.env??process.env,{model:MODELS[model],...(model==='haiku'?{reasoningEffort:'none' as const}:{}),maxTokens:6000,maxRequests:1,retryInvalidResponse:false,allowSchemaFallback:false,...(plain?{jsonSchema:{name:'physician_note',schema:{type:'object',properties:{text:{type:'string'}},required:['text'],additionalProperties:false}}}:{}),preferJsonObject:true,includeUsage:true,signal:deps.signal,onFailure:deps.onFailure,messages:[{role:'system',content:plain?physicianRole(noteSettingCountry(input.source),languageName(input.locale),input.kind)+'\n'+NOTE_DOCUMENT_RULES+(initial?'\n'+INITIAL_NOTE_RULES:'')+'\nUse plain document text, with headings and paragraphs but no Markdown hashes, asterisk emphasis or code fences. Preserve citation numbers and complete URLs. Write one continuous editable document in '+languageName(input.locale)+'. Document type: '+input.kind+'. Follow custom template headings and order. For a FINAL EDITORIAL REVISION, use only the current right document and its existing headings; never restore older left notes, deleted findings or template defaults. Preserve AI proposal labels and references. Return JSON only: {"text":"complete document with headings and paragraphs"}.':extensionPrompt(input.kind,languageName(input.locale))},{role:'user',content:input.source}],validate:raw=>parse(raw)!==null},deps.fetch??fetch);
 if(!usage)return null;deps.signal?.throwIfAborted();const sections=parse(usage.text);if(!sections)return null;
 return {document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:input.locale,generationMode:'standalone',presentation:'formal',extensionKind:input.kind,extensionVersion:1,sourceSnapshot:input.source,model:usage.model,analysisMode:(deps.env??process.env).CONCILIUM_TRAINING_MODE==='1'||trainingModelContext()?'training':'clinical',sections},usage};
}
