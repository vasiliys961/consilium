import {parsePhysicianAgentRequest} from '@/lib/physician-agent';
import {converseWithHub,hubContainsCredential} from '@/lib/hub-assistant';
import {hubBody,hubJson,hubLocalRequest} from '@/lib/hub-server';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=30;
let active=0;const recent:number[]=[];
export async function POST(request:Request){
 if(!hubLocalRequest(request))return hubJson({error:'local_only'},403);
 try{
  const input=await hubBody(request,20000);
  if(input.allowAi!==true)return hubJson({error:'consent_required'},428);
  const checked=parsePhysicianAgentRequest(input);if('error'in checked)return hubJson({error:checked.error},checked.status);
  if(hubContainsCredential(checked.text))return hubJson({error:'credentials_not_allowed'},400);
  const now=Date.now();while(recent.length&&recent[0]<now-60000)recent.shift();
  if(active||recent.length>=8)return hubJson({error:'busy'},429);
  active++;recent.push(now);
  try{return hubJson(await converseWithHub(checked.text,checked.locale,process.env,fetch,request.signal));}finally{active--;}
 }catch{return hubJson({error:'hub_assistant_unavailable'},503);}
}
