import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { billingPool } from './db.ts';
import { billingEnabled } from './config.ts';
import { BillingError } from './types.ts';

let auth: ReturnType<typeof createBillingAuth> | undefined;
export function billingOrigin() {
  const value=process.env.OPUS_BILLING_ORIGIN;
  if (!value) throw new BillingError('billing_not_configured',503);
  const url=new URL(value);
  const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
  if (url.origin!==value || (url.protocol!=='https:' && !(local && process.env.NODE_ENV!=='production'))) throw new BillingError('invalid_billing_origin',503);
  return value;
}
export function getBillingAuth() {
  if (!billingEnabled()) throw new BillingError('billing_disabled',503);
  return auth ??= createBillingAuth();
}
function createBillingAuth() {
  const secret=process.env.OPUS_BILLING_AUTH_SECRET;
  if (!secret || secret.length<32) throw new BillingError('billing_not_configured',503);
  const origin=billingOrigin();
  const pilot=process.env.NODE_ENV!=='production' && ['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname);
  return betterAuth({
    appName:'Doctor Opus', database:billingPool(), secret, baseURL:origin, basePath:'/api/billing/auth',
    trustedOrigins:[origin],
    user:{modelName:'opus_auth_user'}, session:{modelName:'opus_auth_session',cookieCache:{enabled:false}},
    account:{modelName:'opus_auth_account'}, verification:{modelName:'opus_auth_verification'},
    emailAndPassword:{enabled:true,minPasswordLength:12,disableSignUp:!pilot},
    rateLimit:{enabled:true,storage:'database',modelName:'opus_auth_rate_limit',window:60,max:30},
    advanced:{cookiePrefix:'opus_billing'}, plugins:[nextCookies()],
    telemetry:{enabled:false},
  });
}

export async function requireBillingAccount(request: Request) {
  // Session is validated by the library against the DB; account ID is never read from JSON/localStorage.
  const session=await getBillingAuth().api.getSession({headers:request.headers});
  if (!session) throw new BillingError('sign_in_required',401);
  return session.user.id;
}
