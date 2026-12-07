import {HUB_BRIDGE_PAIRING_PATTERN,hubBridgeCompatible} from '../packages/intelligence-hub/bridge-protocol.ts';
import {validateHubExternalResult,verifyHubExternalFiles,type HubExternalResult} from '../packages/intelligence-hub/external-result.ts';
import type {DeviceFamily} from '../packages/intelligence-hub/services.ts';
export const HUB_BRIDGE_URL='http://127.0.0.1:9417';
export interface HubBridgeSession {token:string;expires:number;capabilities?:string[]}
export async function pairHubDeviceBridge(code:string,signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<HubBridgeSession>{
 if(!HUB_BRIDGE_PAIRING_PATTERN.test(code))throw Error('invalid_pairing');
 const response=await fetcher(HUB_BRIDGE_URL+'/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),credentials:'omit',cache:'no-store',signal});
 if(!response.ok)throw Error('pairing_status_'+response.status);const value=await response.json();
 const token=value?.token;
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||value.expiresIn!==900||!hubBridgeCompatible(value))throw Error('pairing_format');
 return {token,expires:Date.now()+900000,capabilities:value.capabilities};
}
export async function receiveHubDeviceExport(session:HubBridgeSession,target:{caseId:string|null;family:DeviceFamily;model:string;title:string},signal:AbortSignal,fetcher:typeof fetch=fetch):Promise<HubExternalResult>{
 if(Date.now()>session.expires||!target.model.trim())throw Error('pair_again');
 const response=await fetcher(HUB_BRIDGE_URL+'/pick',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.token},body:JSON.stringify({caseId:target.caseId,family:target.family,model:target.model}),credentials:'omit',cache:'no-store',signal});
 if(!response.ok)throw Error(response.status===403?'pair_again':'bridge_failed');
 const length=Number(response.headers.get('content-length'));if(!Number.isFinite(length)||length<=0||length>16*1024*1024)throw Error('bridge_failed');
 const value=await response.json();
 if(value.version!==1||value.caseId!==target.caseId||value.family!==target.family||value.model!==target.model)throw Error('bridge_wrong_case');
 const record=validateHubExternalResult({version:1,id:value.id,caseId:value.caseId,serviceId:'device:'+target.family,sourceUrl:'',title:target.title.slice(0,200),text:'',createdAt:value.createdAt,files:[value.file]});
 await verifyHubExternalFiles(record);return record;
}

export async function disconnectHubDeviceBridge(session:HubBridgeSession,fetcher:typeof fetch=fetch){
 await fetcher(HUB_BRIDGE_URL+'/disconnect',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.token},body:'{}',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)});
}

export async function cancelHubDeviceBridge(session:HubBridgeSession,fetcher:typeof fetch=fetch){
 if(!session.capabilities?.includes('cancel'))return;
 await fetcher(HUB_BRIDGE_URL+'/cancel',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.token},body:'{}',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)});
}
