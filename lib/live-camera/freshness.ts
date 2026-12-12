/** Transport timestamps alone cannot prove a camera image is changing. This pilot is conservative: a static target must be moved before capture. */
export class FrameFreshness{
 private frameAt=0;private motionAt=0;private signature='';private frames=0;private remoteAt=0;private remoteSequence=-1;
 private now:()=>number;constructor(now=()=>performance.now()){this.now=now;}
 frame(signature:string){const now=this.now();this.frameAt=now;this.frames++;if(this.signature&&signature!==this.signature)this.motionAt=now;this.signature=signature;}
 remote(sequence:number){if(Number.isSafeInteger(sequence)&&sequence>this.remoteSequence){this.remoteSequence=sequence;this.remoteAt=this.now();}}
 fresh(requireRemote=true){const now=this.now();return this.frames>=2&&this.motionAt>0&&now-this.frameAt<1500&&now-this.motionAt<3500&&(!requireRemote||this.remoteAt>0&&now-this.remoteAt<1500);}
 reset(){this.frameAt=0;this.motionAt=0;this.signature='';this.frames=0;this.remoteAt=0;this.remoteSequence=-1;}
}
