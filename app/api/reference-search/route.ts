import {searchReferences,referenceQuery,REFERENCE_SOURCES,type ReferenceSource,type SearchReply} from '@/lib/reference-search';
export const dynamic='force-dynamic';
const cache=new Map<string,{at:number;reply:SearchReply}>();
export async function POST(request:Request){
 const port=new URL(request.url).port;const allowed=['127.0.0.1','localhost','[::1]'].map(h=>'http://'+h+':'+port);
 if(!allowed.includes(request.headers.get('origin')??''))return Response.json({error:'origin'},{status:403});
 let query:string,source:ReferenceSource|'all';
 try{const raw=await request.text();if(raw.length>1600)throw Error();const body=JSON.parse(raw);query=referenceQuery(body.query);source=body.source??'all';if(source!=='all'&&!REFERENCE_SOURCES.includes(source))throw Error();}catch{return Response.json({error:'query'},{status:400});}
 const key=JSON.stringify([query,source]),saved=cache.get(key);if(saved&&Date.now()-saved.at<60000)return Response.json(saved.reply,{headers:{'Cache-Control':'no-store'}});
 const reply=await searchReferences(query,source,fetch,request.signal);
 if(!reply.failures.length){if(cache.size>100)cache.clear();cache.set(key,{at:Date.now(),reply});}
 return Response.json(reply,{headers:{'Cache-Control':'no-store'}});
}
