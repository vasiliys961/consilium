import type {EndReason} from './end-reason.ts';
export type CameraTransport='webrtc'|'https-frames';
export interface CameraPeer{
 id:string;readonly transport:CameraTransport;
 frame(signature:string):void;canCapture():boolean;consent(allowed:boolean):Promise<void>;
 stop(notify?:boolean,reason?:EndReason):void;diagnostics():Promise<Record<string,unknown>>;
 confirmedFrame?():{frameSequence:number;width:number;height:number;image:string};
 attachVideo?(video:HTMLVideoElement):()=>void;
}
