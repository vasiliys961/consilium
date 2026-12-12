import { billingEnabled } from '@/lib/billing/config';
import BillingScreen from './billing-screen';
export const dynamic='force-dynamic';
export default function BillingPage() {
  return <BillingScreen enabled={billingEnabled()} signupAllowed={process.env.NODE_ENV!=='production'} localTest={process.env.NODE_ENV!=='production'}/>;
}
