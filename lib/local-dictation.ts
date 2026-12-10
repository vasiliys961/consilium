/** Insert, never replace. If the draft changed while recording, append to the latest draft. */
export function insertLocalDictation(current:string,heard:string,original:string,cursor:number){
 const value=heard.trim();if(!value)return current;
 const at=current===original?Math.max(0,Math.min(current.length,cursor)):current.length;
 const before=current.slice(0,at),after=current.slice(at);
 return before+(before&&!/\s$/.test(before)?' ':'')+value+(after&&!/^\s/.test(after)?' ':'')+after;
}
