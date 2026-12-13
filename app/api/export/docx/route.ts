import {fillNoteForm} from '@/packages/protocol-extension/docx-form';
import {createProtocolDocx} from '@/packages/protocol/docx';
export async function POST(request:Request){
 const body=request.headers.get("content-type")?.includes("application/json")?await request.json().catch(()=>null):Object.fromEntries(await request.formData().catch(()=>new FormData()));
 if(!body||typeof body.text!=='string'||typeof body.title!=='string'||body.text.length>250000)return Response.json({error:'invalid_document'},{status:400});
 if(body.template!==undefined&&(typeof body.template!=='string'||body.template.length>7_100_000||request.headers.get('origin')!==new URL(request.url).origin))return Response.json({error:'invalid_template'},{status:400});
 let bytes;try{bytes=typeof body.template==='string'?await fillNoteForm(Uint8Array.from(atob(body.template),character=>character.charCodeAt(0)),body.text,typeof body.locale==='string'?body.locale:'en',typeof body.slot==='string'?Number(body.slot):undefined):createProtocolDocx({title:body.title,text:body.text,locale:typeof body.locale==='string'?body.locale:'ru'});}catch{return Response.json({error:'template_export_failed'},{status:400});}
 if(body.validateOnly===true)return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 return new Response(new Uint8Array(bytes),{headers:{'content-type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','content-disposition':'attachment; filename="clinical-note.docx"','cache-control':'no-store'}});
}
