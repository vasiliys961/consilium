import type {ConductInput} from './conductor.ts';
import type {ReviewedInput} from './privacy-types.ts';
import {redactText} from '../packages/intake/redact.ts';
import {relativeDateCleaner} from './privacy-dates.ts';
import {reviewBeforeSending} from './privacy-client.ts';
export function discussionTextNeedsReview(text:string){const dates=relativeDateCleaner();const cleaned=dates.clean(text);return dates.count()>0||redactText(cleaned).removed>0;}
/** Only the new outgoing text is presented; the approved archive and excerpts stay outside the dialog. */
export async function reviewDiscussionDelta(body:ConductInput,delta:string|undefined,signal?:AbortSignal):Promise<{body:ConductInput;approvedDelta?:ReviewedInput}>{
 if(!delta||!discussionTextNeedsReview(delta))return {body};
 if(!body.text?.startsWith(delta))throw Error('Не удалось выделить новую реплику для проверки.');
 const approvedDelta=await reviewBeforeSending({text:delta,locale:body.locale,sourceLocale:body.sourceLocale,externalSearch:false,task:'interpret',files:[],referenceFiles:[]},'case-discussion-delta',signal);
 return {body:{...body,text:(approvedDelta.text??'')+body.text.slice(delta.length)},approvedDelta};
}
