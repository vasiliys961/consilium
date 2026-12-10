export function instrumentDraftKey(module:string,query:URLSearchParams){const parts=[module,query.get('case')||'standalone',query.get('material')||'all'];if(query.get('result'))parts.push('result',query.get('result')!);if(query.get('handoff'))parts.push('handoff',query.get('handoff')!);return 'instrument:'+JSON.stringify(parts);}

export function instrumentDraftSignature(value:{files:Array<Record<string,unknown>>;[key:string]:unknown}){return JSON.stringify({...value,files:value.files.map(({original,url,originalBinary,originalMime,...file})=>file)});}
