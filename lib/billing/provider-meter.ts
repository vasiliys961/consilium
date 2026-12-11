import { AsyncLocalStorage } from 'node:async_hooks';
import { providerUsdAtoms, type ProviderReceipt } from './provider-cost.ts';

export interface ProviderMeterContext {
  started(): Promise<number>;
  receipt(value: ProviderReceipt): Promise<void>;
  tasks: Promise<void>[];
  persistenceFailed: boolean;
}
type MeterState = { storage: AsyncLocalStorage<ProviderMeterContext>; installed: boolean };
const state = globalThis as typeof globalThis & { __opusProtocolMeter?: MeterState };
const meter = () => state.__opusProtocolMeter ??= { storage: new AsyncLocalStorage<ProviderMeterContext>(), installed: false };
export function providerTarget(input: RequestInfo | URL, init?: RequestInit): ProviderReceipt['provider'] | null {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
  if (method.toUpperCase() !== 'POST') return null;
  if (url.protocol==='https:' && url.hostname==='openrouter.ai' && ['/api/v1/chat/completions','/api/v1/audio/transcriptions'].includes(url.pathname)) return 'openrouter';
  if (url.protocol==='https:' && url.hostname==='api.assemblyai.com' && url.pathname==='/v2/transcript') return 'assemblyai';
  return null;
}
/** Read metadata from a bounded clone. Never return or persist prompts, audio or model output. */
export async function readProviderReceipt(response: Response, provider: ProviderReceipt['provider'], sequence: number): Promise<ProviderReceipt> {
  let receiptId: string | null = response.headers.get('x-request-id'), model = 'unknown', costAtoms: bigint | null = null;
  const accept = (data: unknown) => {
    if (!data || typeof data !== 'object') return;
    const value=data as Record<string,unknown>;
    if (typeof value.id==='string' && /^[a-zA-Z0-9._:-]{1,160}$/.test(value.id)) receiptId=value.id;
    if (typeof value.model==='string' && /^[a-zA-Z0-9/._:-]{1,160}$/.test(value.model)) model=value.model;
    // AssemblyAI duration/rate estimates are NOT an actual bill; keep these on reconciliation.
    if (provider==='openrouter' && value.usage && typeof value.usage==='object') {
      const usage=value.usage as Record<string,unknown>;
      if (Object.hasOwn(usage,'cost')) costAtoms=providerUsdAtoms(usage.cost);
    }
  };
  const reader=response.body?.getReader();
  if (!reader) return {sequence,provider,receiptId,model,costAtoms};
  let timedOut=false;
  const deadline=setTimeout(()=>{timedOut=true;void reader.cancel().catch(()=>{});},90_000);
  deadline.unref?.();
  const decoder=new TextDecoder();let buffer='',length=0;
  const streaming=response.headers.get('content-type')?.includes('text/event-stream');
  try {
    while(true) {
      const part=await reader.read();if(part.done)break;
      length+=part.value.byteLength;if(length>2_000_000)throw Error('usage_response_too_large');
      buffer+=decoder.decode(part.value,{stream:true});
      if(streaming) {
        buffer=buffer.replace(/\r\n/g,'\n');let at:number;
        while((at=buffer.indexOf('\n\n'))>=0) {
          const item=buffer.slice(0,at);buffer=buffer.slice(at+2);
          const data=item.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
          if(data && data!=='[DONE]')try{accept(JSON.parse(data));}catch{}
        }
      }
    }
    buffer+=decoder.decode();
    if(streaming && buffer.trim()) {
      const data=buffer.split('\n').filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
      if(data!=='[DONE]')try{accept(JSON.parse(data));}catch{}
    } else if(!streaming)accept(JSON.parse(buffer));
  } catch {costAtoms=null;}
  finally {clearTimeout(deadline);void reader.cancel().catch(()=>{});reader.releaseLock();}
  if(timedOut)costAtoms=null;
  if(receiptId && !/^[a-zA-Z0-9._:-]{1,160}$/.test(receiptId))receiptId=null;
  return {sequence,provider,receiptId,model,costAtoms};
}
export function installProviderMeter() {
  const current=meter();if(current.installed)return;current.installed=true;
  const original=globalThis.fetch;
  globalThis.fetch=async(input,init)=>{
    const context=current.storage.getStore();
    const provider=context?providerTarget(input,init):null;
    if(context && !provider) {
      const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
      const method=init?.method??(input instanceof Request?input.method:'GET');
      if(method.toUpperCase()==='POST' && !['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('Unmetered provider POST is disabled for billed protocol operations');
    }
    if(!context || !provider)return original(input,init);
    // Persist the start before network I/O; a crash/timeout can never become a zero-cost result.
    const sequence=await context.started();
    try {
      const baseSignal=init?.signal??(input instanceof Request?input.signal:undefined);
      const signal=baseSignal?AbortSignal.any([baseSignal,AbortSignal.timeout(90_000)]):AbortSignal.timeout(90_000);
      const response=await original(input,{...init,signal,redirect:'error'});
      const task=readProviderReceipt(response.clone(),provider,sequence).then(value=>context.receipt(value)).catch(()=>{context.persistenceFailed=true;});
      context.tasks.push(task);return response;
    } catch(error) {
      try{await context.receipt({sequence,provider,receiptId:null,model:'unknown',costAtoms:null});}catch{context.persistenceFailed=true;}
      throw error;
    }
  };
}
export function withProviderMeter<T>(context: ProviderMeterContext, action: () => Promise<T>) {
  installProviderMeter();return meter().storage.run(context,action);
}
