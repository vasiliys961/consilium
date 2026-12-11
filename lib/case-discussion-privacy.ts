import type {ConductInput} from './conductor.ts';
export const CASE_DISCUSSION_PURPOSE='case-discussion-text';
/** The no-modal text route cannot carry original files, pixels, audio or new tools. */
export function isCaseDiscussionBody(body:ConductInput):boolean{
 return body.execution==='discussion'&&typeof body.caseId==='string'&&/^[a-f0-9-]{36}$/i.test(body.caseId)
  &&JSON.stringify(body).length<=500000&&(body.referenceFiles?.length??0)<=32
  &&typeof body.text==='string'&&!/data:(?:image|audio|video)\//i.test(body.text)&&Boolean(body.text.trim())&&body.text.length<=200000
  &&!body.files?.length&&!body.speech&&!body.equipment&&!body.drugLabels?.length
  &&body.externalSearch===false&&body.consilium!==true&&body.secondOpinion!==true&&body.task==='interpret'
  &&(body.referenceFiles??[]).every(file=>Boolean(file.text?.trim())&&!/data:(?:image|audio|video)\//i.test(file.text??'')&&(file.text?.length??0)<=16000&&!file.image&&!file.binary&&!file.audio&&!file.frames?.length&&!file.masks?.length);
}

export const CASE_DISCUSSION_INSTRUCTION='CASE DISCUSSION: Answer the latest physician question using retained results. No new image, OCR, file interpretation, literature search or independent opinion is requested. Do not repeat the complete assessment or unchanged lists of missing information. Reassess only what the new question or correction changes. Do not write new studyReports; no study has been read again. Keep unavailable doses and unassessed materials explicit only when they affect this question. A saved source identity binding and its processing status take precedence over an older model claim that a local filename was absent. Processed-but-unreadable is different from never processed; anonymization renames attachments without making them different files. A physician clarification about mixed synthetic cases or different patients overrides earlier attempts to combine them. Different institutions alone do not prove different patients or resolve anatomical discrepancies; distinguish origin, timing and ownership, asking a focused clarification only if necessary.';
