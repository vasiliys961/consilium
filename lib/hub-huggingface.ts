/** Credential check only. No inference, storage, model prompt or payment. */
export async function checkHubHuggingFace(token:unknown,fetcher:typeof fetch=fetch,signal?:AbortSignal){
 if(typeof token!=='string'||!/^hf_[A-Za-z0-9]{12,200}$/.test(token))throw Error('invalid_token');
 const response=await fetcher('https://huggingface.co/api/whoami-v2',{headers:{Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',signal:AbortSignal.any([AbortSignal.timeout(10000),...(signal?[signal]:[])])});
 if(!response.ok)throw Error('credential_check_failed');
 const body=await response.json();if(typeof body.name!=='string')throw Error('credential_check_failed');
 return {identityVerified:true,inferenceVerified:false,credentialStored:false};
}
