export function instrumentDraftKey(module:string,query:URLSearchParams){return 'instrument:'+JSON.stringify([module,query.get('case')||'standalone',query.get('material')||'all']);}
