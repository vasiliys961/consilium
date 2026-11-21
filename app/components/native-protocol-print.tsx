'use client';
import {createPortal} from 'react-dom';
export function NativeProtocolPrint({text,locale,onClose}:{text:string;locale:string;onClose:()=>void}){
 const ru=locale==='ru';
 return createPortal(<section id="concilium-native-print" role="region" aria-label={ru?'Печатный протокол':'Printable note'} style={{position:'fixed',inset:0,zIndex:10000,overflow:'auto',background:'white',color:'#111',padding:32}}>
  <nav className="native-print-controls" style={{display:'flex',gap:16,marginBottom:24}}><button type="button" onClick={()=>window.print()}>{ru?'Печать / сохранить PDF':'Print / save PDF'}</button><button type="button" onClick={onClose}>{ru?'Вернуться в редактор':'Return to editor'}</button></nav>
  <article lang={locale} dir={locale==='ar'?'rtl':'ltr'}><h1>{ru?'Протокол осмотра':'Clinical note'}</h1><div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontFamily:'Georgia,serif',fontSize:16,lineHeight:1.5}}>{text}</div></article>
  <style>{'@media print{@page{size:A4;margin:15mm}body{margin:0!important}body>*{display:none!important}body>#concilium-native-print{display:block!important;position:static!important;overflow:visible!important;padding:0!important}.native-print-controls{display:none!important}#concilium-native-print h1{font-size:18pt}#concilium-native-print article{color:#000}#concilium-native-print article div{font-size:11pt!important}}'}</style>
 </section>,document.body);
}
