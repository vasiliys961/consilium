import type {ModelFailure} from './gateway.ts';
import {noteModel} from '../packages/protocol-extension/note.ts';
import {verifyPrivacy} from './privacy-ticket.ts';import {parseLocale} from './locale.ts';import {priceUsd} from './cost.ts';import {generateExtendedProtocol} from './protocol-extension.ts';import {extensionKind} from '../packages/protocol-extension/catalog.ts';
export async function extendedProtocolPost(request:Request,generate=generateExtendedProtocol){
 const raw=await request.text();if(raw.length>240000)return Response.json({error:'size'},{status:413});let body;try{body=JSON.parse(raw);}catch{return Response.json({error:'input'},{status:400});}
 if(!body||(body.model!==undefined&&!noteModel(body.model))||(body.format!==undefined&&body.format!=='note')||!extensionKind(body.kind)||typeof body.source!=='string'||!body.source.trim()||body.source.length>100000)return Response.json({error:'input'},{status:400});
 const {privacy,...reviewed}=body.privacyReview??{};if(!privacy?.consent||reviewed.text!==body.source||!verifyPrivacy(reviewed,privacy.token))return Response.json({error:'privacy_review_required'},{status:428});
 let failure:ModelFailure|undefined;
 try{request.signal.throwIfAborted();const result=await generate({kind:body.kind,locale:parseLocale(body.locale),source:body.source,...(body.model?{model:body.model}:{}),...(body.format?{format:body.format}:{})},{signal:request.signal,onFailure:reason=>{failure=reason;}});if(!result){console.warn('PROTOCOL_FORMAT_FAILURE '+JSON.stringify({kind:body.kind,locale:parseLocale(body.locale),model:body.model??'haiku',reason:failure??'unavailable'}));return Response.json({error:'protocol_generation_failed_no_retry',reason:failure??'unavailable'},{status:502});}request.signal.throwIfAborted();
 const {usage}=result;return Response.json({document:result.document,usage:{model:usage.model,inputTokens:usage.inputTokens,outputTokens:usage.outputTokens,durationMs:usage.durationMs,...(usage.billedUsd!==undefined?{billedUsd:usage.billedUsd}:{}),estimatedUsd:priceUsd(usage.model,usage.inputTokens,usage.outputTokens)}},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:request.signal.aborted?'cancelled':'protocol_generation_failed_no_retry'},{status:request.signal.aborted?499:502});}
}
