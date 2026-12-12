/** QR scanning and camera permission are separate from loss of an established stream. */
export class FrameLiveness {
 private lastPoll:number;
 private claimedAt?:number;
 private lastFrame?:number;
 private now:()=>number;
 constructor(role:'owner'|'phone',now=()=>performance.now()) {
  this.now=now;this.lastPoll=now();
  if(role==='phone')this.claimedAt=this.lastPoll;
 }
 poll(claimed:boolean) {
  this.lastPoll=this.now();
  if(claimed&&this.claimedAt===undefined)this.claimedAt=this.lastPoll;
 }
 frame(){this.lastFrame=this.now();}
 status(){return {pollAgeMs:Math.round(this.now()-this.lastPoll),frameAgeMs:this.lastFrame===undefined?null:Math.round(this.now()-this.lastFrame),claimed:this.claimedAt!==undefined};}
 expired(){
  const now=this.now();
  if(now-this.lastPoll>8000)return true;
  if(this.claimedAt===undefined)return false; // Server owns the two-minute invitation deadline.
  return this.lastFrame===undefined?now-this.claimedAt>30000:now-this.lastFrame>8000;
 }
}
