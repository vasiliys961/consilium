import {EXTENSION_TEMPLATES,extensionKind,type ExtensionKind} from './catalog.ts';
import {extensionHeading} from './headings.ts';
import type {ProtocolDocument} from '../protocol/document.ts';
import {LIVE_LANGS} from '../../lib/live-camera/copy.ts';
export type PersonalProtocolLayout={version:1;name:string;kind:ExtensionKind;locale:string;sections:{id:string;title:string}[]};
function sameSections(kind:ExtensionKind,sections:readonly {id:string}[]){const expected=EXTENSION_TEMPLATES[kind];return sections.length===expected.length&&new Set(sections.map(s=>s.id)).size===expected.length&&sections.every(s=>(expected as readonly string[]).includes(s.id));}
export function supportsProtocolLayout(document:ProtocolDocument){return extensionKind(document.extensionKind)&&LIVE_LANGS.includes(document.locale as typeof LIVE_LANGS[number])&&sameSections(document.extensionKind,document.sections);}
export function readProtocolLayout(input:unknown):PersonalProtocolLayout|null{
 if(!input||typeof input!=='object')return null;const value=input as PersonalProtocolLayout;
 if(value.version!==1||!extensionKind(value.kind)||!LIVE_LANGS.includes(value.locale as typeof LIVE_LANGS[number])||typeof value.name!=='string'||!value.name.trim()||value.name.trim().length>80||/[\u0000-\u001f\u007f]/.test(value.name)||!Array.isArray(value.sections)||!value.sections.every(s=>s&&typeof s.id==='string'&&typeof s.title==='string'&&s.title.trim()&&s.title.trim().length<=160&&!/[\u0000-\u001f\u007f]/.test(s.title))||!sameSections(value.kind,value.sections))return null;
 // Deliberately copy headings only. Neither template examples nor patient text are reusable content.
 return {version:1,name:value.name.trim(),kind:value.kind,locale:value.locale,sections:value.sections.map(({id,title})=>({id,title:title.trim()}))};
}
export function protocolLayout(document:ProtocolDocument,name:string):PersonalProtocolLayout|null{return readProtocolLayout({version:1,name,kind:document.extensionKind,locale:document.locale,sections:document.sections.map(({id,title})=>({id,title}))});}
export function applyProtocolLayout(document:ProtocolDocument,input:unknown):ProtocolDocument{
 const layout=readProtocolLayout(input);if(!layout||layout.kind!==document.extensionKind||layout.locale!==document.locale||!sameSections(layout.kind,document.sections))throw Error('incompatible_protocol_layout');
 const sections=new Map(document.sections.map(section=>[section.id,section]));return {...document,edited:true,sections:layout.sections.map(({id,title})=>({...sections.get(id)!,title}))};
}
export function defaultProtocolLayout(document:ProtocolDocument):ProtocolDocument{
 if(!document.extensionKind)throw Error('extension_required');return applyProtocolLayout(document,{version:1,name:'Default',kind:document.extensionKind,locale:document.locale,sections:EXTENSION_TEMPLATES[document.extensionKind].map(id=>({id,title:extensionHeading(document.locale,id)}))});
}
/** Apply presentation only after the validated response succeeds; never send template headings as source facts. */
export function retainProtocolLayout(previous:ProtocolDocument,generated:ProtocolDocument):ProtocolDocument{
 const layout=protocolLayout(previous,'Current');if(!layout||generated.extensionKind!==previous.extensionKind||generated.locale!==previous.locale)return generated;return {...generated,sections:applyProtocolLayout(generated,layout).sections};
}
