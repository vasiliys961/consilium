/** Bounded transport counters only: no text, pixels, identities, addresses or user-agent. */
export const FRAME_COUNTERS=['videoFrames','readyState','width','height','encoded','oversized','encodeSlow','emptyBlob','uploadAttempts','uploaded','httpStatus','errors'] as const;
export type FrameStatus=Partial<Record<typeof FRAME_COUNTERS[number],number>>&{error?:string};
const ERRORS=['none','network','abort','decode','canvas','frame_size','invalid_frame','other'];
export function frameStatus(value:unknown):FrameStatus {
 const safe:FrameStatus={};if(!value||typeof value!=='object'||Array.isArray(value))return safe;
 for(const key of FRAME_COUNTERS){const n=(value as FrameStatus)[key];if(typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=10_000_000)safe[key]=n;}
 const error=(value as FrameStatus).error;if(typeof error==='string'&&ERRORS.includes(error))safe.error=error;
 return safe;
}
