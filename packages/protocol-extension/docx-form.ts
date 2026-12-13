import {formParagraphs} from './form-slots.ts';
import {catalogZip} from '../intake/zip.ts';
import {packDocxParts} from '../protocol/docx.ts';
const xml=(text:string)=>text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
/** Preserve the user's local DOCX package, headers, images, page settings and styles. No template bytes reach an LLM. */
export async function fillNoteForm(bytes:Uint8Array,text:string,locale='en',slot?:number){
 if(bytes.length>5*1024*1024||text.length>100000)throw Error('form_size');
 const entries=catalogZip(bytes,'full');if(entries.length>200||entries.some(item=>/vbaProject|activeX|embeddings/i.test(item.name)))throw Error('form_unsupported');
 const files:Record<string,Uint8Array|string>={};let total=0;
 for(const entry of entries){const data=await entry.open(2_000_000);if(!data)throw Error('form_unreadable');total+=data.length;if(total>20_000_000)throw Error('form_size');if(/\.rels$/i.test(entry.name)&&/TargetMode\s*=\s*["']External["']/i.test(new TextDecoder().decode(data)))throw Error('form_external_relationship');files[entry.name]=data;}
 const body=files['word/document.xml'];if(!body)throw Error('form_document');let source=new TextDecoder().decode(body as Uint8Array);if(/<!DOCTYPE/i.test(source))throw Error('form_xml');
 const positions=formParagraphs(source),markers=positions.filter(item=>item.safe&&item.text.trim()==='{{NOTE}}');
 if(slot===undefined&&markers.length!==1)throw Error('form_insertion_required');
 const target=slot===undefined?markers[0].index:slot;
 if(!Number.isInteger(target)||!positions.some(item=>item.index===target&&item.safe))throw Error('form_insertion_required');
 const original=[...source.matchAll(/<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g)][target!][0],properties=original.match(/<w:pPr\b[^>]*>[\s\S]*?<\/w:pPr>/)?.[0]??'<w:pPr></w:pPr>',runProperties=original.match(/<w:rPr\b[^>]*>[\s\S]*?<\/w:rPr>/)?.[0]??'';
 const paragraphProperties=locale==='ar'&&!/<w:bidi\b/.test(properties)?properties.replace('</w:pPr>','<w:bidi/></w:pPr>'):properties;
 const paragraphs=text.split(/\r?\n/).map(line=>`<w:p>${paragraphProperties}<w:r>${runProperties}<w:t xml:space="preserve">${xml(line)}</w:t></w:r></w:p>`).join('');
 let index=0;source=source.replace(/<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g,paragraph=>index++===target?paragraphs:paragraph);
 files['word/document.xml']=source;return packDocxParts(files);
}
