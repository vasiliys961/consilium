import {readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';
import {extensionKind,type ExtensionKind} from '../packages/protocol-extension/catalog.ts';
import {isNoteCountry,type NoteCountry} from '../packages/protocol-extension/country-note-templates.ts';
import {LIVE_LANGS} from './live-camera/copy.ts';
export type NoteTemplate={version:1;name:string;sources?:{title:string;url:string;year?:string}[];country?:NoteCountry;kind:ExtensionKind;locale:string;region?:string;useForm?:boolean;form?:{name:string;data:string;slot?:number};text:string};
function valid(value:unknown):value is NoteTemplate{const v=value as NoteTemplate;return Boolean(v&&v.version===1&&extensionKind(v.kind)&&LIVE_LANGS.includes(v.locale as typeof LIVE_LANGS[number])&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=80&&typeof v.text==='string'&&v.text.trim()&&v.text.length<=30000&&(v.sources===undefined||Array.isArray(v.sources)&&v.sources.length<=6&&v.sources.every(s=>typeof s.title==='string'&&s.title.length<=300&&typeof s.url==='string'&&/^https:\/\//.test(s.url)))&&(v.country===undefined||isNoteCountry(v.country))&&(v.useForm===undefined||typeof v.useForm==='boolean')&&(v.region===undefined||typeof v.region==='string'&&v.region.length<=80)&&(!v.form||typeof v.form.name==='string'&&typeof v.form.data==='string'&&v.form.data.length<=7100000&&(v.form.slot===undefined||Number.isInteger(v.form.slot)&&v.form.slot>=0)));}
const key=(kind:ExtensionKind,locale:string,region='',country?:NoteCountry)=>country&&country!=='international'?'protocol-note-templates:v2:'+JSON.stringify([kind,locale,region,country]):'protocol-note-templates:v1:'+JSON.stringify([kind,locale,region]);
function items(value:unknown,kind:ExtensionKind,locale:string,region='',country?:NoteCountry){if(value===undefined)return [];const v=value as {version:number;items:NoteTemplate[]};if(v?.version!==1||!Array.isArray(v.items)||v.items.length>16||!v.items.every(item=>valid(item)&&item.kind===kind&&item.locale===locale&&(item.region??'')===region&&(item.country??'international')===(country??'international')))throw Error('template_collection');return v.items;}
export async function readNoteTemplates(kind:ExtensionKind,locale:string,region='',country?:NoteCountry){return items((await readVaultDraftVersioned(key(kind,locale,region,country))).value,kind,locale,region,country);}
export async function saveNoteTemplate(value:NoteTemplate){if(!valid(value))throw Error('template');for(let n=0;n<3;n++){const stored=await readVaultDraftVersioned(key(value.kind,value.locale,value.region??'',value.country)),all=items(stored.value,value.kind,value.locale,value.region??'',value.country),next=[{...value,name:value.name.trim()},...all.filter(item=>item.name.normalize('NFKC').toLowerCase()!==value.name.trim().normalize('NFKC').toLowerCase())];if(next.length>16)throw Error('template_limit');try{await writeVaultDraftVersioned(key(value.kind,value.locale,value.region??'',value.country),{version:1,items:next},stored.revision);return next;}catch(error){if(!(error instanceof Error)||error.message!=='draft_changed_in_another_tab'||n===2)throw error;}}throw Error('template_conflict');}
/** Explicit file selection only; local extraction never invokes OCR, a model or a remote fetch. */
export async function readNoteTemplateFile(file:File){if(file.size>5*1024*1024)throw Error('template_size');const bytes=new Uint8Array(await file.arrayBuffer());let text:string|null;
 if(/\.(txt|md)$/i.test(file.name))text=new TextDecoder().decode(bytes);
 else if(/\.docx$/i.test(file.name))text=await (await import('../packages/docs/docx.ts')).fullTextFromDocx(bytes);
 else if(/\.pdf$/i.test(file.name))text=await (await import('../packages/docs/pdf.ts')).textFromPdf(bytes);
 else throw Error('template_format');
 if(!text?.trim()||text.length>30000||/^# doctor-opus-(?:pdf-closed|docx-cut)=/m.test(text))throw Error('template_unreadable');
 return (await import('../packages/intake/redact.ts')).redactText(text).text;
}

/** A completed document can supply structure, but its original bytes can never become the export blank. */
export async function readNoteTemplateImport(file:File,options:{kind:ExtensionKind;locale:string;example:boolean}):Promise<{text:string;form?:NoteTemplate['form']}>{
 const text=await readNoteTemplateFile(file);
 if(options.example)return {text:(await import('../packages/protocol-extension/note-template-workflow.ts')).noteStructureFromExample(text,options.kind,options.locale)};
 if(!/\.docx$/i.test(file.name))return {text};
 const bytes=new Uint8Array(await file.arrayBuffer());let data='';for(let i=0;i<bytes.length;i+=32768)data+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const form:NonNullable<NoteTemplate['form']>={name:file.name,data:btoa(data)};const rows=await(await import('../packages/protocol-extension/form-slots.ts')).readFormSlots(form.data);const markers=rows.filter(item=>item.text.trim()==='{{NOTE}}');form.slot=markers.length===1?markers[0].index:undefined;
 return {text,form};
}
