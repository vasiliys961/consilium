import type {CameraTransport} from './transport.ts';
export type PhoneCredential={id:string;phoneToken:string;transport?:CameraTransport};
/** Stop/navigation during a delayed claim or permission prompt must never revive the camera. */
export async function claimPhoneSource(options:{claim:()=>Promise<PhoneCredential>;acquire:()=>Promise<MediaStream>;current:()=>boolean;claimed:(credential:PhoneCredential)=>void;release:(credential:PhoneCredential)=>Promise<unknown>}){
 const credential=await options.claim();
 if(!options.current()){await options.release(credential);return null;}
 options.claimed(credential);
 let stream:MediaStream;
 try{stream=await options.acquire();}catch(error){await options.release(credential);throw error;}
 if(!options.current()){stream.getTracks().forEach(track=>track.stop());await options.release(credential);return null;}
 return {credential,stream};
}
