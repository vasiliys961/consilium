import {protocolBillingState} from '@/lib/concilium-billing';
export const dynamic='force-dynamic';
export async function GET(request:Request){return protocolBillingState(request);}
