import {withModelMode} from '@/lib/model-mode';
import {readLibrarySearchRequest,approveLibrarySearchPlan} from '@/lib/library-search-approval';
import {planLibrarySearch} from '@/lib/library-search-plan';
export const dynamic='force-dynamic';
let active=0;const recent:number[]=[];
async function handle(request:Request){
 const url=new URL(request.url),host=request.headers.get('host');
 if(!host||!['127.0.0.1','localhost','[::1]'].some(name=>host===`${name}:${url.port}`)||request.headers.get('origin')!==`http://${host}`)return Response.json({error:'origin'},{status:403});
 const raw=await request.text();if(raw.length>30000)return Response.json({error:'size'},{status:413});
 let value;try{value=JSON.parse(raw);}catch{return Response.json({error:'json'},{status:400});}
 const parsed=readLibrarySearchRequest(value);if(!parsed)return Response.json({error:'privacy_review_required'},{status:428});
 const now=Date.now();while(recent[0]<now-60000)recent.shift();
 if(active>=1||recent.length>=12)return Response.json({error:'busy'},{status:429});
 active++;recent.push(now);
 try{const result=await planLibrarySearch(parsed.text,parsed.locale,{OPENROUTER_API_KEY:process.env.OPENROUTER_API_KEY},fetch,request.signal);return Response.json({...result,search:approveLibrarySearchPlan(parsed.text,result.plan)},{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({error:'search_plan_failed'},{status:502});}finally{active--;}
}
export const POST=withModelMode(handle);
