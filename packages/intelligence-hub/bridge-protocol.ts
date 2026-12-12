export const HUB_BRIDGE_PROTOCOL_VERSION=1;
export const HUB_BRIDGE_PAIRING_PATTERN=/^(?:\d{8}|[A-Za-z0-9_-]{43})$/;
export interface HubBridgeHello {version:string;protocolVersion?:number;capabilities?:string[]}
export function hubBridgeCompatible(value:unknown):value is HubBridgeHello {
 if(!value||typeof value!=='object')return false;
 const v=value as HubBridgeHello;
 if(typeof v.version!=='string'||!/^\d+\.\d+\.\d+$/.test(v.version))return false;
 return v.version==='0.1.0'&&v.protocolVersion===undefined||v.protocolVersion===HUB_BRIDGE_PROTOCOL_VERSION&&Array.isArray(v.capabilities)&&v.capabilities.includes('file-export');
}
export type HubBridgeDownload={os:'windows'|'macos';url:string;sha256:string;bytes:number;preview:boolean};
export function hubBridgeDownloads(value:unknown):HubBridgeDownload[]{
 const v=value as {protocolVersion?:number;downloads?:HubBridgeDownload[]};
 if(v?.protocolVersion!==HUB_BRIDGE_PROTOCOL_VERSION||!Array.isArray(v.downloads)||v.downloads.length>4)return [];
 return v.downloads.filter(item=>item&&['windows','macos'].includes(item.os)&&/^\/downloads\/opus-hub-bridge-[a-z0-9-]+\.zip$/.test(item.url)&&/^[a-f0-9]{64}$/.test(item.sha256)&&Number.isSafeInteger(item.bytes)&&item.bytes>0&&item.bytes<400*1024*1024&&item.preview===true);
}
