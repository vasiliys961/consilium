import {verifiedLibrarySearchPlan} from '@/lib/library-search-approval';
import {withModelMode} from "@/lib/model-mode";
import {validCaseInput} from '@/lib/input-validation';
import {verifyPrivacy} from '@/lib/privacy-ticket';
import {answerLibrary} from '@/lib/library-answer';
export const dynamic='force-dynamic';
async function handlePost(request:Request){
 const url=new URL(request.url),host=request.headers.get('host');
 if(!host||!['127.0.0.1','localhost','[::1]'].some(name=>host===`${name}:${url.port}`)||request.headers.get('origin')!==`http://${host}`)return Response.json({error:'origin'},{status:403});
 const raw=await request.text();if(raw.length>12000000)return Response.json({error:'size'},{status:413});
 let data;try{data=JSON.parse(raw);}catch{return Response.json({error:'json'},{status:400});}
 const reviewed=data?.reviewed??data;
 if(!validCaseInput(reviewed))return Response.json({error:'invalid'},{status:400});
 const {privacy,...body}=reviewed as typeof reviewed & {privacy?:{consent?:boolean;token?:string}};
 if(!privacy?.consent||!verifyPrivacy(body,privacy.token))return Response.json({error:'privacy_review_required'},{status:428});
 if(!body.text?.trim()||!(body.referenceFiles??[]).some((file:{librarySource?:unknown;text?:string;image?:string})=>file.librarySource&&(file.text?.trim()||file.image)))return Response.json({error:'no_excerpts'},{status:400});
 const searchPlan=data?.search?verifiedLibrarySearchPlan(data.search,body.text):undefined;
 if(data?.search&&!searchPlan)return Response.json({error:'invalid_search_plan'},{status:400});
 try{return Response.json(await answerLibrary(body,{OPENROUTER_API_KEY:process.env.OPENROUTER_API_KEY},fetch,searchPlan));}
 catch(error){if(error instanceof Error&&error.message==='unrelated_excerpts')return Response.json({error:'no_relevant_excerpts'},{status:422});return Response.json({error:'answer_failed'},{status:502});}
}

export const POST=withModelMode(handlePost);
