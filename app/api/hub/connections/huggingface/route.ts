import {hubBody,hubJson,hubLocalRequest} from '@/lib/hub-server';
import {checkHubHuggingFace} from '@/lib/hub-huggingface';
export const runtime='nodejs';export const dynamic='force-dynamic';
let active=0;const recent:number[]=[];
export async function POST(request:Request){
 if(!hubLocalRequest(request))return hubJson({error:'local_only'},403);
 try{
  const body=await hubBody(request,1024);if(body.consent!==true)return hubJson({error:'consent_required'},428);
  const now=Date.now();while(recent.length&&recent[0]<now-60000)recent.shift();if(active||recent.length>=8)return hubJson({error:'busy'},429);
  active++;recent.push(now);
  try{return hubJson(await checkHubHuggingFace(body.token,fetch,request.signal));}finally{active--;}
 }catch{return hubJson({error:'credential_check_failed'},400);}
}
