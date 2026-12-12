'use client';
import {useEffect,useRef,useState} from 'react';
import {materialThumbnail,materialFileType,type ThumbnailMaterial} from '@/lib/material-thumbnail';
const previews=new Map<string,string>();
export function MaterialThumbnail({file,size=64,decorative=false}:{file:ThumbnailMaterial;size?:number;decorative?:boolean}){
 const root=useRef<HTMLSpanElement>(null),[derived,setDerived]=useState(''),[failed,setFailed]=useState(false);
 const source=materialThumbnail(file);
 useEffect(()=>{setDerived('');setFailed(false);if(source||!file.binary||!/\.(dcm|dicom)$/i.test(file.name)||file.binary.length>12*1024*1024)return;let active=true;
  const key=file.sha256??'';const cached=key?previews.get(key):undefined;if(cached){setDerived(cached);return;}
  const render=async()=>{try{const {parseDicom}=await import('@/packages/radiology/dicom');if(!active)return;const bytes=Uint8Array.from(atob(file.binary!),c=>c.charCodeAt(0)),{window:geometry,pixels}=parseDicom(bytes);const original=document.createElement('canvas');original.width=geometry.width;original.height=geometry.height;original.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pixels),geometry.width,geometry.height),0,0);const canvas=document.createElement('canvas'),scale=Math.min(1,128/geometry.width,128/geometry.height);canvas.width=Math.max(1,Math.round(geometry.width*scale));canvas.height=Math.max(1,Math.round(geometry.height*scale));canvas.getContext('2d')?.drawImage(original,0,0,canvas.width,canvas.height);const preview=canvas.toDataURL('image/png');if(active){if(previews.size>=64)previews.delete(previews.keys().next().value!);if(key)previews.set(key,preview);setDerived(preview);}}catch{/* Unsupported encoding stays a truthful file-type tile. */}};
  if(typeof IntersectionObserver==='undefined'){void render();return()=>{active=false;};}
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void render();}});if(root.current)observer.observe(root.current);return()=>{active=false;observer.disconnect();};
 },[source,file.sha256,file.binary,file.name]);
 const image=source||derived;
 return <span ref={root} style={{width:size,height:size,display:'inline-flex',flexShrink:0,alignItems:'center',justifyContent:'center',background:'#e9efeb',border:'1px solid #c4d2c8',borderRadius:6,overflow:'hidden',verticalAlign:'middle',marginInlineEnd:10}}>{image&&!failed?<img src={image} alt={decorative?'':file.name} loading="lazy" onError={()=>setFailed(true)} style={{width:'100%',height:'100%',objectFit:'contain'}}/>:<span aria-label={file.name} style={{font:'600 12px system-ui,sans-serif',color:'#456356'}}>{materialFileType(file.name)}</span>}</span>;
}
