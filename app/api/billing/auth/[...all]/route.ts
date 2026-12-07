import { toNextJsHandler } from 'better-auth/next-js';
import { getBillingAuth } from '@/lib/billing/auth';
import { billingFailure } from '@/lib/billing/http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function handle(request: Request) {
  try { const handlers=toNextJsHandler(getBillingAuth());return request.method==='GET'?handlers.GET(request):handlers.POST(request); }
  catch(error) { return billingFailure(error); }
}
export {handle as GET,handle as POST};
