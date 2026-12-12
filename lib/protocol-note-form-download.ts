/** Native attachment download works in Safari/WebView without relying on transient blob URLs. */
export async function downloadNoteForm(form:{name:string;data:string;slot?:number},text:string,locale:string){
 const checked=await fetch('/api/export/docx',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:form.name,text,locale,template:form.data,...(form.slot!==undefined?{slot:String(form.slot)}:{}),validateOnly:true})});if(!checked.ok)throw Error('template_export_failed');
 const target='note-form-'+crypto.randomUUID(),frame=document.createElement('iframe');frame.name=target;frame.hidden=true;document.body.appendChild(frame);
 const post=document.createElement('form');post.method='POST';post.action='/api/export/docx';post.target=target;post.hidden=true;
 for(const [name,value]of Object.entries({title:form.name,text,locale,template:form.data,...(form.slot!==undefined?{slot:String(form.slot)}:{})})){const field=document.createElement('input');field.type='hidden';field.name=name;field.value=value;post.appendChild(field);}
 document.body.appendChild(post);post.submit();post.remove();setTimeout(()=>frame.remove(),300000);
}
