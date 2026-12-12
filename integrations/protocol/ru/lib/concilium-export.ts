/** Embedded exports use the parent workstation's HTTP download / print surface. */
export function exportThroughConcilium(format:'docx'|'print',text:string,locale='ru'):boolean{
 if(typeof window==='undefined'||window.parent===window)return false;
 const params=new URLSearchParams(window.location.search),session=params.get('conciliumSession')??'',origin=params.get('conciliumOrigin')??'';
 const port=process.env.NEXT_PUBLIC_CONCILIUM_PROTOCOL_PREVIEW==='1'?'3257':process.env.NEXT_PUBLIC_CONCILIUM_PREVIEW==='1'?'3207':'3107';
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(session)||![`http://127.0.0.1:${port}`,`http://localhost:${port}`].includes(origin))return false;
 window.parent.postMessage({type:'concilium.protocol.export',session,format,text,locale},origin);return true;
}
