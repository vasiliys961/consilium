'use client';
import {useEffect,useRef,useState} from 'react';
import {noteTemplateLines} from '@/packages/protocol-extension/note-template-display';
import styles from './protocol-extension-editor.module.css';
/** The textarea stays the real editable/control surface; its mirror only colors retained template lines. */
export function ProtocolTemplateInput({label,value,template,disabled,onChange,onSelect}:{label:string;value:string;template:string;disabled:boolean;onChange:(text:string)=>void;onSelect:(start:number,end:number)=>void}){
 const editor=useRef<HTMLTextAreaElement>(null),mirror=useRef<HTMLPreElement>(null),[width,setWidth]=useState<number>();
 useEffect(()=>{const element=editor.current;if(!element)return;const measure=()=>setWidth(element.clientWidth+2);measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();},[]);
 const lines=noteTemplateLines(value,template);
 return <div className={styles.templateInput}><pre aria-hidden="true" ref={mirror} className={styles.inputMirror} style={{width}}>{lines.map((line,index)=><span key={index} className={line.template?styles.retainedTemplate:undefined}>{line.text}{index<lines.length-1?'\n':''}</span>)}{'\n'}</pre><textarea ref={editor} aria-label={label} className={styles.largeText+' '+styles.mirroredInput} rows={20} maxLength={100000} disabled={disabled} value={value} onChange={event=>onChange(event.target.value)} onSelect={event=>onSelect(event.currentTarget.selectionStart,event.currentTarget.selectionEnd)} onScroll={event=>{if(mirror.current)mirror.current.style.transform='translate('+(-event.currentTarget.scrollLeft)+'px,'+(-event.currentTarget.scrollTop)+'px)';}}/></div>;
}
