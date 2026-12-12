/** A receiving computer may be covered by another app. Only leaving/closing its page ends the session. */
export function bindReceiverLifecycle(target:EventTarget,stop:()=>void){
 let ended=false;const end=()=>{if(ended)return;ended=true;stop();};
 target.addEventListener('pagehide',end);
 return()=>{target.removeEventListener('pagehide',end);end();};
}
