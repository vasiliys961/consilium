import {complete,type ModelResult} from './gateway.ts';
import {languageName,type Locale} from './locale.ts';
import {protocolModel} from '../packages/protocol/generate.ts';
import {extensionKind,type ExtensionKind} from '../packages/protocol-extension/catalog.ts';
import {extensionPrompt,parseExtension} from '../packages/protocol-extension/core.ts';
import type {ProtocolDocument} from '../packages/protocol/document.ts';
/** Uses the existing independent protocol model and existing request-scoped Haiku training policy. */
export async function generateExtendedProtocol(input:{kind:ExtensionKind;locale:Locale;source:string},deps:{env?:Record<string,string|undefined>;fetch?:typeof fetch;signal?:AbortSignal}={}):Promise<{document:ProtocolDocument;usage:ModelResult}|null>{
 if(!extensionKind(input.kind)||typeof input.source!=='string'||!input.source.trim()||input.source.length>100000)return null;
 deps.signal?.throwIfAborted();const usage=await complete(deps.env??process.env,{model:protocolModel('standalone'),maxTokens:6000,maxRequests:1,retryInvalidResponse:false,allowSchemaFallback:false,preferJsonObject:true,includeUsage:true,signal:deps.signal,messages:[{role:'system',content:extensionPrompt(input.kind,languageName(input.locale))},{role:'user',content:input.source}],validate:raw=>parseExtension(raw,input.kind,input.locale,input.source)!==null},deps.fetch??fetch);
 if(!usage)return null;deps.signal?.throwIfAborted();const sections=parseExtension(usage.text,input.kind,input.locale,input.source);if(!sections)return null;
 return {document:{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale:input.locale,generationMode:'standalone',presentation:'formal',extensionKind:input.kind,extensionVersion:1,sourceSnapshot:input.source,model:usage.model,analysisMode:usage.model==='anthropic/claude-haiku-5.5'?'training':'clinical',sections},usage};
}
