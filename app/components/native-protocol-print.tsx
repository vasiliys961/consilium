'use client';
import {createPortal} from 'react-dom';
import {nativeProtocolExportCopy} from '@/lib/native-protocol-export-copy';
export function NativeProtocolPrint({text,locale,onClose,title}:{text:string;locale:string;onClose:()=>void;title?:string}){
 const copy=nativeProtocolExportCopy(locale);
 return createPortal(<section id="concilium-native-print" role="region" aria-label={title??copy.title} style={{position:'fixed',inset:0,zIndex:10000,overflow:'auto',background:'white',color:'#111',padding:32}}>
  <nav className="native-print-controls" style={{display:'flex',gap:16,marginBottom:24}}><button type="button" onClick={()=>window.print()}>{copy.print}</button><button type="button" onClick={onClose}>{copy.back}</button></nav>
  <article lang={locale} dir={locale==='ar'?'rtl':'ltr'}><h1>{title??copy.title}</h1><div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontFamily:'Georgia,serif',fontSize:16,lineHeight:1.5}}>{text}</div></article>
  <style>{'@media print{@page{size:A4;margin:15mm}body{margin:0!important}body>*{display:none!important}body>#concilium-native-print{display:block!important;position:static!important;overflow:visible!important;padding:0!important}.native-print-controls{display:none!important}#concilium-native-print h1{font-size:18pt}#concilium-native-print article{color:#000}#concilium-native-print article div{font-size:11pt!important}}'}</style>
 </section>,document.body);
}
