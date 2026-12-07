/** Local case ownership only. Events contain IDs and lifecycle flags, never medical text. */
export const CASE_LIFECYCLE_EVENT='concilium-case-lifecycle';
const CHANNEL='concilium-case-lifecycle-v1';
type CaseState={id:string;status:'active'|'closed';deletedAt?:string};
export function isActiveCase(value:CaseState|undefined|null){return Boolean(value&&value.status==='active'&&!value.deletedAt);}
export function standaloneHref(href:string){
 const url=new URL(href,'http://localhost');
 for(const key of ['case','returnCase','material','report','lookup','document','new'])url.searchParams.delete(key);
 return url.pathname+url.search+url.hash;
}
const transfers=['doctor-opus-copilot-consult-v1','doctor-opus-consult-case-draft-v1','consilium-guideline-topic-v1','doctor-opus-guided-tour-v1'];
export function clearCaseTransfers(storage:Storage,caseId?:string){
 for(const key of transfers){
  const raw=storage.getItem(key);if(!raw)continue;
  try{const value=JSON.parse(raw);if(!caseId||value.caseId===caseId)storage.removeItem(key);}catch{storage.removeItem(key);}
 }
 for(const key of Array.from({length:storage.length},(_,i)=>storage.key(i)).filter((k):k is string=>Boolean(k))){
  if(!/^concilium-phone-(?:session|consult-session|inbox-session)(?::|$)/.test(key))continue;
  if(caseId&&!key.endsWith(':'+caseId))continue;
  try{const value=JSON.parse(storage.getItem(key)??'{}');if(value.token)storage.removeItem('concilium-phone-since:'+value.token);}catch{}
  storage.removeItem(key);
 }
}
export function notifyCaseLifecycle(value:CaseState){
 if(typeof window==='undefined')return;
 const detail={id:value.id,status:value.status,deletedAt:value.deletedAt};
 window.dispatchEvent(new CustomEvent(CASE_LIFECYCLE_EVENT,{detail}));
 if(typeof BroadcastChannel!=='undefined'){const channel=new BroadcastChannel(CHANNEL);channel.postMessage(detail);channel.close();}
}
export function onCaseLifecycle(listener:(value:CaseState)=>void){
 if(typeof window==='undefined')return()=>{};
 const receive=(value:unknown)=>{if(!value||typeof value!=='object')return;const x=value as CaseState;if(typeof x.id==='string'&&['active','closed'].includes(x.status))listener(x);};
 const local=(event:Event)=>receive((event as CustomEvent).detail);
 window.addEventListener(CASE_LIFECYCLE_EVENT,local);
 const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel(CHANNEL):null;
 if(channel)channel.onmessage=event=>receive(event.data);
 return()=>{window.removeEventListener(CASE_LIFECYCLE_EVENT,local);channel?.close();};
}
