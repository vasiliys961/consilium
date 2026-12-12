'use client';
import {useEffect,useState} from 'react';
import type {ProtocolDocument} from '@/packages/protocol/document';
import {applyProtocolLayout,defaultProtocolLayout,protocolLayout,supportsProtocolLayout,type PersonalProtocolLayout} from '@/packages/protocol-extension/layout';
import {protocolLayoutCopy} from '@/packages/protocol-extension/layout-copy';
import {readPersonalProtocolLayouts,savePersonalProtocolLayout} from '@/lib/personal-protocol-layouts';
import styles from './protocol-extension-editor.module.css';

export function ProtocolLayoutEditor({document,disabled,onChange}:{document:ProtocolDocument;disabled:boolean;onChange:(document:ProtocolDocument)=>void}){
 const kind=document.extensionKind!,locale=document.locale,c=(key:Parameters<typeof protocolLayoutCopy>[1])=>protocolLayoutCopy(locale,key);
 const [items,setItems]=useState<PersonalProtocolLayout[]>([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[name,setName]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{let active=true;void readPersonalProtocolLayouts(kind,locale).then(items=>{if(active){setItems(items);setReady(true);}}).catch(()=>{if(active)setNotice(c('error'));});return()=>{active=false;};},[kind,locale]);
 // Legacy partial documents stay editable in the existing editor; their sections are never discarded.
 if(!supportsProtocolLayout(document))return null;
 function alter(id:string,title:string){onChange({...document,edited:true,sections:document.sections.map(section=>section.id===id?{...section,title}:section)});setNotice('');}
 function move(index:number,offset:number){const sections=[...document.sections],next=index+offset;if(next<0||next>=sections.length)return;[sections[index],sections[next]]=[sections[next],sections[index]];onChange({...document,edited:true,sections});setNotice('');}
 async function save(){const layout=protocolLayout(document,name);if(!layout||busy||disabled)return;setBusy(true);try{setItems(await savePersonalProtocolLayout(layout));setName(layout.name);setNotice(c('saved'));}catch(error){setNotice(c(error instanceof Error&&error.message==='protocol_layout_limit'?'limit':'error'));}finally{setBusy(false);}}
 const locked=disabled||busy;
 return <details className={styles.personalLayout}><summary>{c('title')}</summary><p className={styles.muted}>{c('hint')}</p>
  <label>{c('choose')}<select aria-label={c('choose')} disabled={locked||!ready} value={items.some(item=>item.name===name)?name:''} onChange={event=>{const selected=items.find(item=>item.name===event.target.value);if(!selected)return;try{onChange(applyProtocolLayout(document,selected));setName(selected.name);setNotice('');}catch{setNotice(c('error'));}}}><option value="">—</option>{items.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
  <div className={styles.layoutRows}>{document.sections.map((section,index)=><div key={section.id}><label>{index+1}. {c('heading')}<input aria-label={c('heading')+' '+(index+1)} value={section.title} aria-invalid={!section.title.trim()} maxLength={160} disabled={locked} onChange={event=>alter(section.id,event.target.value)}/></label><button type="button" aria-label={c('up')+' · '+section.title} disabled={locked||index===0} onClick={()=>move(index,-1)}>↑</button><button type="button" aria-label={c('down')+' · '+section.title} disabled={locked||index===document.sections.length-1} onClick={()=>move(index,1)}>↓</button></div>)}</div>
  <label>{c('name')}<input aria-label={c('name')} value={name} maxLength={80} disabled={locked} onChange={event=>{setName(event.target.value);setNotice('');}}/></label><div className={styles.actions}><button type="button" disabled={locked||!ready||!protocolLayout(document,name)} onClick={()=>void save()}>{c('save')}</button><button type="button" disabled={locked} onClick={()=>{onChange(defaultProtocolLayout(document));setName('');setNotice('');}}>{c('reset')}</button></div>{notice&&<p role="status">{notice}</p>}
 </details>;
}
