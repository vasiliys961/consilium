import {integrationStatus} from '@/lib/local-integrations';
import {requestUsesTraining} from '@/lib/model-mode';
export const dynamic='force-dynamic';
export async function GET(request:Request){const status=await integrationStatus();if(requestUsesTraining(request)){status.radiology.running=false;for(const edition of Object.values(status.protocol))edition.running=false;}return Response.json(status,{headers:{'Cache-Control':'no-store'}});}
