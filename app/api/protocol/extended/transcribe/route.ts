import {withProtocolBilling} from '@/lib/billing/protocol-operation';
import {transcribeProtocolAudio} from '@/lib/protocol-extension-audio';
export const maxDuration=90;
export const POST=(request:Request)=>withProtocolBilling(request,'protocol.transcribe',()=>transcribeProtocolAudio(request));
