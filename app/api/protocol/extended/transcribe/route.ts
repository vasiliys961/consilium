import {transcribeProtocolAudio} from '@/lib/protocol-extension-audio';
export const maxDuration=90;
export const POST=(request:Request)=>transcribeProtocolAudio(request);
