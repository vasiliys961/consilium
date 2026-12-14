/** Initial protocol only: keep the selected outline even when free dictation overwrites a heading. */
export const INITIAL_NOTE_SOURCE='[INITIAL PROTOCOL: FREE PHYSICIAN INPUT]';
const heading=(line:string)=>/^[^:：\n]{1,159}[:：]$/.test(line.trim());
const normalized=(text:string)=>text.normalize('NFKC').trim().replace(/\s+/g,' ');
// Split presentation clauses without interpreting clinical values or changing their characters.
const fragments=(text:string)=>text.match(/[^\n]+?(?:[.!?。;；](?=\s|$)|$)/g)??[];
export type InitialNotePart={text:string;nearHeading:string;origin:'physician'|'retained-template'};
export function initialNoteParts(input:string,template:string):InitialNotePart[]{
 const templateLines=template.replace(/\r\n?/g,'\n').split('\n');
 const whole=new Set(templateLines.filter(line=>!heading(line)).map(normalized).filter(Boolean));
 const clauses=new Set(templateLines.filter(line=>!heading(line)).flatMap(fragments).map(normalized).filter(Boolean));
 const parts:InitialNotePart[]=[];let nearHeading='';
 for(const line of input.replace(/\r\n?/g,'\n').split('\n')){
  if(!line.trim())continue;
  if(heading(line)){nearHeading=line.trim();continue;}
  const retained=whole.has(normalized(line));
  const row:InitialNotePart[]=[];
  for(const text of retained?[line]:fragments(line)){
   if(!text.trim())continue;
   const origin=retained||clauses.has(normalized(text))?'retained-template':'physician';
   if(row.at(-1)?.origin===origin)row[row.length-1].text+=text;else row.push({text,nearHeading,origin});
  }
  parts.push(...row);
 }
 return parts;
}
export function initialNoteStructure(input:string,template:string){
 const selected=template.split(/\r?\n/).map(line=>line.trim()).filter(heading);
 const current=input.split(/\r?\n/).map(line=>line.trim()).filter(heading);
 return [...new Set([...selected,...current])].join('\n');
}
/** Only present text is included. Original template clinical prose is never restored after deletion. */
export function initialNoteEvidence(input:string,template:string){
 const parts=initialNoteParts(input,template),rows=(origin:InitialNotePart['origin'])=>parts.filter(part=>part.origin===origin).map(({text,nearHeading})=>JSON.stringify({nearHeading,text})).join('\n');
 return INITIAL_NOTE_SOURCE+'\n[PHYSICIAN ADDITIONS — priority over conflicting generic template wording; nearHeading is cursor location, NOT clinical classification]\n'+rows('physician')+'\n[RETAINED TEMPLATE WORDING — use only if accepted for this note and consistent with the physician additions; placeholders supply no fact]\n'+rows('retained-template');
}
export const INITIAL_NOTE_RULES=`INITIAL PROTOCOL COMPOSITION: The doctor can write one free narrative anywhere in the left input, including before the first heading or under the wrong heading. The selected outline is a guide, not an assignment of clinical facts by cursor position. The source separates physician additions from unchanged retained template wording. First identify the meaning of ALL physician additions, then compose the whole protocol under the selected outline. Every clinically meaningful addition must survive in its proper section, even when it contradicts a retained normal phrase. Specific patient observations override generic retained template wording. Do not copy the JSON keys, source markers, nearHeading labels or instructions into the document.
Put reported symptoms (including reported fever) in presenting complaints. Put onset, duration and progression in history of the current illness. Put physical examination findings, location, side and percussion/auscultation findings in physical examination, never only in diagnosis/assessment. Keep existing imaging/test findings distinct from future ordered tests; include them with the illness history or a supplied results heading. Put the physician's stated diagnosis in assessment with its supplied level of certainty. Do not invent a code, cause, severity or new diagnosis in this formatting action. Place a bare drug/dose mentioned with the physician plan in therapy as the physician's supplied entry, not automatically in current medicines too. Only describe actual use when explicitly supplied. Do not invent route, frequency, duration or start status.
Resolve generic template contradictions by OMITTING the conflicting default, never by inventing its opposite. When physician additions report fever/a bare temperature complaint and supersede a retained generic temperature-normal phrase, keep the symptom in complaints/history. Without an explicitly supplied current examination temperature, the examination field must be exactly its translated empty label (Russian: "Температура:"). Missing measurement data does NOT mean the test/measurement was not performed. Do not write "Температура при осмотре не измерялась", "температуру не измерял", "не измерено", "currently abnormal", "not normal", "not measured" or any equivalent unless the physician actually supplied that specific fact. Do not add explanations about the absent value; an empty colon field is sufficient. Preserve an explicit measured value, an explicitly stated not-measured status, or explicit dated history/current distinctions when supplied. If the additions do not address temperature, unrelated accepted retained wording still follows the general rule. Positive wheezes must replace a retained no-wheeze phrase; localized percussion dullness must be described in physical examination. If a real temporal distinction is explicitly supplied, preserve it rather than deleting either dated observation. Preserve unrelated accepted retained wording, but never restore deleted template facts. Keep the selected complaint heading even if free typing overwrote that heading in the input. Leave empty fields as labels with a colon; no dangling units or dots, underscore tokens, normal measurements, filler or missing-data advice. Before returning, check that the complaint, duration, physical findings, existing test findings, physician diagnosis and supplied drug/dose from the additions each appear in the appropriate part of the document. This is one formatting call; clinical suggestions require the separate explicit clinical action.`;
