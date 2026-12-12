import type {LivePeer} from './peer.ts';
export type CapturedFrame={id:string;caseId:string;capturedAt:string;width:number;height:number;image:string;source:'phone-camera'|'synthetic-target'};
/** The capture surface takes a MediaStream; transport/source selection is outside it. */
export function observeVideo(video:HTMLVideoElement,stream:MediaStream,peer:LivePeer){
 video.srcObject=stream;void video.play().catch(()=>{});let cancelled=false,callback=0;const canvas=document.createElement('canvas');canvas.width=24;canvas.height=24;const context=canvas.getContext('2d',{willReadFrequently:true});let last=0;
 const frame=()=>{if(cancelled)return;if(video.readyState>=2&&video.videoWidth&&context&&video.currentTime!==last){last=video.currentTime;context.drawImage(video,0,0,24,24);const data=context.getImageData(0,0,24,24).data;let hash=2166136261;for(let i=0;i<data.length;i+=4)hash=Math.imul(hash^(data[i]>>3)^((data[i+1]>>3)<<5)^((data[i+2]>>3)<<10),16777619);peer.frame(String(hash>>>0));}if(typeof video.requestVideoFrameCallback==='function')callback=video.requestVideoFrameCallback(frame);};
 if(typeof video.requestVideoFrameCallback==='function')callback=video.requestVideoFrameCallback(frame);else{video.srcObject=null;throw Error('frame_callback_required');}
 return()=>{cancelled=true;video.cancelVideoFrameCallback(callback);video.srcObject=null;};
}
export function captureVideo(video:HTMLVideoElement,peer:LivePeer,id:string,caseId:string,source:CapturedFrame['source']='phone-camera'):CapturedFrame{
 if(!peer.canCapture()||video.readyState<2||!video.videoWidth||video.videoWidth>4096||video.videoHeight>4096)throw Error('frame_not_fresh');
 const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const context=canvas.getContext('2d');if(!context)throw Error('frame_unavailable');context.drawImage(video,0,0);if(!peer.canCapture())throw Error('frame_not_fresh');return {id,caseId,capturedAt:new Date().toISOString(),width:canvas.width,height:canvas.height,image:canvas.toDataURL('image/png'),source};
}
export function syntheticTarget(){const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d')!;let count=0;const stream=canvas.captureStream(10);const timer=setInterval(()=>{if(stream.getTracks().every(track=>track.readyState==='ended')){clearInterval(timer);return;}ctx.fillStyle='#122824';ctx.fillRect(0,0,640,360);ctx.fillStyle='#9af6b2';ctx.fillRect((count*7)%560,180,60,60);ctx.font='28px monospace';ctx.fillText('SYNTHETIC · '+(++count),25,65);ctx.fillText(new Date().toISOString().slice(11,23),25,115);},100);stream.getTracks()[0].addEventListener('ended',()=>clearInterval(timer),{once:true});return stream;}
