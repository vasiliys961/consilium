// Browser display only. All authorization, price and receipt decisions stay on the server.
export function createProtocolBillingFetch(original:typeof fetch) {
 const pending=new Map<string,string>();
 const emit=(value:any)=>{
  const bill=value?.billing;
  if(!bill || !['reserved','review','released','settled'].includes(bill.state))return;
  window.dispatchEvent(new CustomEvent('opus.protocol.billing',{detail:{state:bill.state,debitedUnits:String(bill.debitedUnits??'0'),service:bill.service}}));
 };
 return async(input:RequestInfo|URL,init:RequestInit,key:string)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href);
  if(url.origin!==location.origin)throw Error('Local protocol origin required');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  const signature=[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('');
  let id=pending.get(signature);if(!id){id=crypto.randomUUID();if(pending.size>=32)pending.delete(pending.keys().next().value!);pending.set(signature,id);}
  const headers=new Headers(init.headers);headers.set('x-opus-operation-id',id);headers.set('x-opus-ui-language',document.documentElement.lang||'en');
  const response=await original(input,{...init,headers});
  if(response.headers.get('content-type')?.includes('text/event-stream')) {
   if(response.headers.get('x-opus-billing')!=='1'){pending.delete(signature);return response;}
   void(async()=>{const reader=response.clone().body?.getReader();if(!reader)return;const decoder=new TextDecoder();let buffer='';try{while(true){const part=await reader.read();if(part.done)break;buffer+=decoder.decode(part.value,{stream:true});if(buffer.length>2_000_000)break;let at:number;while((at=buffer.indexOf('\n\n'))>=0){const item=buffer.slice(0,at);buffer=buffer.slice(at+2);const data=item.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');try{const value=JSON.parse(data);if(value.type==='billing')emit(value);}catch{}}}}finally{reader.releaseLock();pending.delete(signature);}})().catch(()=>{});
  } else void response.clone().json().then(emit).catch(()=>{}).finally(()=>pending.delete(signature));
  return response;
 };
}
