import type {PrivacyFrame} from './vision-privacy.ts';
/** Local consent only: any frame, mask or manual-review change invalidates it synchronously. */
export function privacyConsentBinding(frames:readonly PrivacyFrame[]){return JSON.stringify(frames.map(frame=>({id:frame.frameId,sha256:frame.sha256,modality:frame.modality,width:frame.width,height:frame.height,redactions:frame.redactions,pixel:frame.pixelReviewSha256,visual:frame.visualReviewSha256})));}
