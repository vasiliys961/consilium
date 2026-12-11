import {verifyPrivacy,signPrivacy} from './privacy-ticket.ts';
import {CHAT_TEXT_PURPOSE} from './privacy-chat.ts';
import {parseLocale} from './locale.ts';
import {readLibrarySearchPlan,type LibrarySearchPlan} from './library-search-intent.ts';
function record(value:unknown):value is Record<string,unknown>{return Boolean(value&&typeof value==='object'&&!Array.isArray(value));}
export function readLibrarySearchRequest(value:unknown){
 if(!record(value)||!record(value.reviewed)||!record(value.reviewed.privacy))return null;
 const {privacy,...body}=value.reviewed;
 if(privacy.consent!==true||!verifyPrivacy({purpose:CHAT_TEXT_PURPOSE,body},privacy.token))return null;
 if(typeof body.text!=='string'||!body.text.trim()||body.text.length>6500||body.externalSearch===true||body.files||body.referenceFiles||body.speech)return null;
 return {text:body.text,locale:parseLocale(body.locale)};
}
const purpose='library-search-plan/v1';
export function approveLibrarySearchPlan(query:string,plan:LibrarySearchPlan){return {query,plan,token:signPrivacy({purpose,query,plan})};}
export function verifiedLibrarySearchPlan(value:unknown,query:string):LibrarySearchPlan|undefined{
 if(!record(value)||value.query!==query||!verifyPrivacy({purpose,query,plan:value.plan},value.token))return undefined;
 return readLibrarySearchPlan(JSON.stringify(value.plan))??undefined;
}
