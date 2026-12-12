/** Local development feature boundary. Do not expose this as authenticated SaaS. */
export function hubLocalRequest(request:Request){
 const url=new URL(request.url),host=request.headers.get('host');
 if(!host||!['http:','https:'].includes(url.protocol))return false;
 try{
  // NextRequest normalizes 127.0.0.1 / ::1 to localhost. Match Origin to the
  // actual Host, while requiring both destinations to remain on loopback.
  const destination=new URL(url.protocol+'//'+host);
  const loopback=['127.0.0.1','localhost','[::1]'];
  return loopback.includes(url.hostname)&&loopback.includes(destination.hostname)
   &&destination.host===host&&destination.port===url.port
   &&request.headers.get('origin')===destination.origin
   &&request.headers.get('sec-fetch-site')!=='cross-site';
 }catch{return false;}
}
export function hubJson(value:unknown,status=200){return Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
export async function hubBody(request:Request,max:number){
 if(!request.headers.get('content-type')?.startsWith('application/json'))throw Error('format');
 const reader=request.body?.getReader();if(!reader)throw Error('format');
 let length=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>max){await reader.cancel();throw Error('size');}chunks.push(value);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}finally{reader.releaseLock();}
}
