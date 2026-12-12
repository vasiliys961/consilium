import type {ConductInput} from './conductor.ts';
import type {ReviewedInput} from './privacy-types.ts';
import {isCaseDiscussionBody} from './case-discussion-privacy.ts';
import {preparePrivacy} from './privacy-prepare.ts';
import {verifyPrivacy} from './privacy-ticket.ts';
/** Preserve a manually reviewed delta exactly; its ordinary review ticket cannot approve pixels or the rest of the discussion. */
export async function prepareDiscussionBody(body:ConductInput,approvedDelta?:ReviewedInput){
 if(!isCaseDiscussionBody(body))throw Error('discussion_text_only');
 if(!approvedDelta)return (await preparePrivacy(body)).body;
 const {privacy,...delta}=approvedDelta;
 if(!privacy?.consent||!verifyPrivacy(delta,privacy.token)||typeof delta.text!=='string'||!delta.text.trim()||!body.text?.startsWith(delta.text)||delta.files?.length||delta.referenceFiles?.length||delta.speech||delta.equipment||delta.drugLabels?.length||delta.externalSearch!==false||delta.consilium||delta.secondOpinion)throw Error('discussion_delta_review_required');
 const suffix=await preparePrivacy({...body,text:body.text.slice(delta.text.length)});
 return {...suffix.body,text:delta.text+(suffix.body.text??'')};
}
