'use client';
import {useEffect,useRef,useState} from 'react';
import type {CaseFile} from '@/lib/conductor';
import {materialThumbnail} from '@/lib/material-thumbnail';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {MaterialThumbnail} from './material-thumbnail';
import {useWorkspaceLanguage} from './workspace-language';
import styles from '@/app/workspace.module.css';

/** Explicit local viewing only. Never performs an upload or an external URL fetch. */
export function MaterialSourceView({file,disabled=false,compact=false,description=''}:{file:CaseFile;disabled?:boolean;compact?:boolean;description?:string}){
 const {language}=useWorkspaceLanguage();const [open,setOpen]=useState(false);
 return <><button type="button" className={styles.materialPreviewButton} disabled={disabled} onClick={()=>setOpen(true)} aria-label={caseDialogueCopy(language,'preview')+' · '+file.name}>
  <MaterialThumbnail file={file} size={compact?40:80} decorative/>{compact&&<span>{file.name}</span>}
 </button>{open&&<LocalMaterialDialog file={file} description={description} onClose={()=>setOpen(false)}/>}</>;
}
function LocalMaterialDialog({file,onClose,description}:{file:CaseFile;onClose:()=>void;description:string}){
 const {language,t}=useWorkspaceLanguage(),dialog=useRef<HTMLDialogElement>(null),[image,setImage]=useState<string|null>(materialThumbnail(file)),[pdf,setPdf]=useState(''),[loading,setLoading]=useState(false);
 const c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 useEffect(()=>{const element=dialog.current;element?.showModal();return()=>element?.close();},[]);
 useEffect(()=>{
  let active=true,url='';
  if(!file.binary)return;
  if(/\.pdf$/i.test(file.name)){try{const bytes=Uint8Array.from(atob(file.binary),value=>value.charCodeAt(0));url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));setPdf(url);}catch{}return()=>{if(url)URL.revokeObjectURL(url);};}
  if(!image&&/\.(dcm|dicom)$/i.test(file.name)){setLoading(true);void import('@/packages/radiology/dicom').then(({parseDicom})=>{
    if(!active)return;const {window:geometry,pixels}=parseDicom(Uint8Array.from(atob(file.binary!),value=>value.charCodeAt(0)));if(!active)return;
    const canvas=document.createElement('canvas');canvas.width=geometry.width;canvas.height=geometry.height;canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels),geometry.width,geometry.height),0,0);setImage(canvas.toDataURL('image/png'));
   }).catch(()=>{/* Keep the retained original available in its module. */}).finally(()=>{if(active)setLoading(false);});}
  return()=>{active=false;};
 },[file]);
 return <dialog ref={dialog} className={styles.materialDialog} onCancel={onClose} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <header><h2>{file.name}</h2><button type="button" onClick={onClose}>{t('Закрыть')}</button></header><p>{c('localPreview')}</p>
  <div className={description?styles.sourceCompare:undefined}><div>{loading?<p role="status">{t('Подготавливаем материалы…')}</p>:pdf?<iframe title={file.name} src={pdf} className={styles.materialPdf}/>:image?<img className={styles.materialOriginal} src={image} alt={file.name}/>:file.text?<pre className={styles.materialText}>{file.text}</pre>:<p>{c('noPreview')}</p>}</div>{description&&<section><h3>{t('Описание изображения')}</h3><pre className={styles.materialText}>{description}</pre></section>}</div>
 </dialog>;
}
