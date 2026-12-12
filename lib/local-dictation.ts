/** Insert, never replace. If the draft changed while recording, append to the latest draft. */
export function insertLocalDictation(current:string,heard:string,original:string,cursor:number){
 const value=heard.trim();if(!value)return current;
 const at=current===original?Math.max(0,Math.min(current.length,cursor)):current.length;
 const before=current.slice(0,at),after=current.slice(at);
 return before+(before&&!/\s$/.test(before)?' ':'')+value+(after&&!/^\s/.test(after)?' ':'')+after;
}

/** A low-level silence gate, not speech recognition or a voice-activity guarantee. */
export function audioHasSignal(samples:Float32Array){let energy=0,peak=0;if(!samples.length)return false;for(const v of samples){if(!Number.isFinite(v))return false;energy+=v*v;peak=Math.max(peak,Math.abs(v));}return Math.sqrt(energy/samples.length)>=0.001&&peak>=0.005;}
