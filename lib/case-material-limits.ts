export const CASE_FILE_MIB=24;
export const CASE_FILE_LIMIT=CASE_FILE_MIB*1024*1024;
export const CASE_RADIOLOGY_FILE_MIB=64;
export const CASE_RADIOLOGY_FILE_LIMIT=CASE_RADIOLOGY_FILE_MIB*1024*1024;
export const CASE_REQUEST_MB=40;
export const CASE_REQUEST_LIMIT=CASE_REQUEST_MB*1_000_000;
export const CASE_REQUEST_TOO_LARGE='Запрос превышает 40 МБ. Разберите материалы в несколько этапов. Большие книги можно добавить в Личную библиотеку.';

export function encodeCaseRequest(value:unknown):string{
 const json=JSON.stringify(value);
 if(new TextEncoder().encode(json).byteLength>CASE_REQUEST_LIMIT)throw Error(CASE_REQUEST_TOO_LARGE);
 return json;
}

export async function readCaseRequest(request:Request):Promise<string|null>{
 const length=Number(request.headers.get('content-length'));
 if(length>CASE_REQUEST_LIMIT)return null;
 if(!request.body)return '';
 const reader=request.body.getReader();
 const decoder=new TextDecoder();
 const chunks:string[]=[];
 let received=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   received+=value.byteLength;
   if(received>CASE_REQUEST_LIMIT){
    void reader.cancel().catch(()=>{});
    return null;
   }
   chunks.push(decoder.decode(value,{stream:true}));
  }
  return chunks.join('')+decoder.decode();
 }finally{reader.releaseLock();}
}
