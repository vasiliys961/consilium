'use client';
import {forwardRef,useRef,useState,type InputHTMLAttributes} from 'react';
import {useWorkspaceLanguage} from './workspace-language';
/** The OS file-input caption follows browser language; this control follows the app. */
export const LocalizedFileInput=forwardRef<HTMLInputElement,InputHTMLAttributes<HTMLInputElement>>(function LocalizedFileInput({onChange,className,style,...props},ref){
 const {t}=useWorkspaceLanguage();const input=useRef<HTMLInputElement|null>(null);const [names,setNames]=useState<string[]>([]);
 return <span className={className} style={{display:'inline-flex',gap:8,alignItems:'center',flexWrap:'wrap',...style}}>
  <input {...props} type="file" hidden ref={node=>{input.current=node;if(typeof ref==='function')ref(node);else if(ref)ref.current=node;}} onChange={event=>{setNames(Array.from(event.currentTarget.files??[],file=>file.name));onChange?.(event);}}/>
  <button type="button" disabled={props.disabled} aria-label={props['aria-label']} onClick={event=>{event.preventDefault();input.current?.click();}}>{t(props.multiple?'Выбрать файлы':'Выбрать файл')}</button>
  <span aria-live="polite">{names.length?names.join(', '):t('Файл не выбран')}</span>
 </span>;
});
