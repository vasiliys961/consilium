const channelName='concilium-case-module-saved';
const returnKey='returnCase';
export const CASE_MODULE_SAVED='concilium-case-module-confirmation';

export function caseModuleWindowHref(href:string,caseId:string){
 const url=new URL(href,window.location.origin);
 url.searchParams.set(returnKey,caseId);
 return url.pathname+url.search+url.hash;
}

export function keepCaseModuleWindow(href:string){
 const caseId=new URLSearchParams(window.location.search).get(returnKey);
 return caseId?caseModuleWindowHref(href,caseId):href;
}

export function onCaseModuleSaved(refresh:()=>void){
 if(typeof BroadcastChannel==='undefined')return ()=>{};
 const channel=new BroadcastChannel(channelName);
 channel.addEventListener('message',refresh);
 return ()=>channel.close();
}

/** The caller has already saved the material. Independent module visits retain their own navigation. */
export function confirmCaseModuleSaved(caseId:string,anchor:'saved-results'|'case-discussion'='saved-results'){
 const sourceCaseId=new URLSearchParams(window.location.search).get(returnKey);
 if(sourceCaseId!==caseId)return false;
 if(typeof BroadcastChannel!=='undefined'){
  const channel=new BroadcastChannel(channelName);
  channel.postMessage('saved');
  channel.close();
 }
 window.location.assign('/workspace?case='+encodeURIComponent(caseId)+'#'+anchor);
 return true;
}

export function closeCaseModuleWindow(caseId:string){
 window.close();
 // Some browsers handle a requested popup as a normal tab and refuse to close it.
 // In that case, load the saved case in this tab.
 window.setTimeout(()=>{
  if(!window.closed)window.location.replace('/workspace?case='+encodeURIComponent(caseId));
 },0);
}
