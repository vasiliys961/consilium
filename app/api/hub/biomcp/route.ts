import {hubBody,hubJson,hubLocalRequest} from '@/lib/hub-server';
import {hubBioMcpRuntime,searchHubBioMcp,hubBioMcpReferences,HUB_BIOMCP_VERSION} from '@/lib/hub-biomcp';
import {parsePhysicianAgentRequest} from '@/lib/physician-agent';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=60;
let active=false;const recent:number[]=[];
export async function POST(request:Request){
 if(!hubLocalRequest(request))return hubJson({error:'local_only'},403);
 try{
  const body=await hubBody(request,12000);
  if(body.action==='status')return hubJson({installed:Boolean(await hubBioMcpRuntime()),version:HUB_BIOMCP_VERSION,source:'europepmc'});
  if(body.action!=='search'||body.consent!==true)return hubJson({error:'consent_required'},428);
  const reviewed=parsePhysicianAgentRequest(body);if('error'in reviewed)return hubJson({error:reviewed.error},reviewed.status);
  if(reviewed.text.length>256)return hubJson({error:'invalid_query'},400);
  const now=Date.now();while(recent.length&&recent[0]<now-60000)recent.shift();
  if(active||recent.length>=6)return hubJson({error:'busy'},429);
  active=true;recent.push(now);
  try{
   const original=await searchHubBioMcp(reviewed.text,request.signal);
   const results=hubBioMcpReferences(original);
   return hubJson({results,original,query:reviewed.text,engine:'BioMCP',version:HUB_BIOMCP_VERSION,source:'europepmc',retrievedAt:new Date().toISOString(),limitedTo:5});
  }finally{active=false;}
 }catch{return hubJson({error:'biomcp_unavailable'},503);}
}
