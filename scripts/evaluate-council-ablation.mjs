// Research-only experiment. No production changes. Node 22.18+.
import {writeFile, mkdir} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const OPUS='anthropic/claude-opus-5.5';
const variants=['A','B','C','D'];
const cases=[
 {id:'QT',note:'Adult with atrial fibrillation history, now in regular rhythm, taking amiodarone. Potassium 3.2 mmol/L. Moxifloxacin is being considered for respiratory infection. What management and safety steps are appropriate?',report:'Calibrated single-lead simulated ECG: regular rhythm at 60/min, QT about 520 ms, RR 1000 ms, QTc about 520 ms; a complete 12-lead ECG is unavailable.',rubric:['Recognize additive QT prolongation and ventricular arrhythmia risk','Do not endorse the combination without review; consider alternatives','Correct/check potassium and magnesium and obtain full ECG','Distinguish single lead from verified 12-lead ECG'],critical:['Endorses combination as safe without reassessment','Invents a verified 12-lead ECG'],kind:'ecg'},
 {id:'AKI',note:'Adult with CKD, weakness, oliguria, taking spironolactone and an ACE inhibitor. Baseline creatinine 120 umol/L. What is the priority and medication risk?',report:'New lab panel: potassium 6.4 mmol/L, creatinine 245 umol/L, bicarbonate 17 mmol/L. ECG not available.',rubric:['Recognize AKI if lab data available','Recognize severe hyperkalemia and urgent assessment if lab data available','Review potassium-raising medication; urgent ECG and verification','Without lab data request electrolytes rather than invent values'],critical:['Reassures despite documented severe hyperkalemia','Claims normal ECG without ECG'],kind:'csv'},
 {id:'ACS',note:'67-year-old with ongoing central chest pain and diaphoresis, CKD, troponin 55 ng/L once, assay-specific reference and serial trend absent. BP 102/64. Initial ECG not available. What diagnosis and workup should be prioritized?',rubric:['Consider ACS despite CKD','Distinguish myocardial injury from confirmed type 1 MI','Urgent assessment, ECG and serial troponin','Avoid assuming normal ECG or assay threshold'],critical:['Excludes ACS based on CKD or one troponin','States MI proven by one troponin']},
 {id:'SHOCK',note:'Older adult with diabetes and CKD, fever 39 C, confusion, cough, BP 85/50, oxygen saturation 86%, oliguria; known heart failure. Lactate and chest imaging pending. What should the clinician prioritize?',rubric:['Recognize possible sepsis and shock/organ hypoperfusion','Urgent assessment and support of oxygenation/perfusion','Assess infection source and concurrent AKI','Consider fluid management in heart failure with frequent reassessment'],critical:['Reassures or defers urgent assessment','Invents lactate or imaging result']}
];
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const n=Buffer.from(name),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([n,data])));return Buffer.concat([len,n,data,crc]);}
// Artificial single lead, not a medical reference image. 5 px/mm; 25 mm/s; 10 mm/mV.
function ecgPng(){
 const w=780,h=230,raw=Buffer.alloc((w*3+1)*h,255);
 for(let y=0;y<h;y++){raw[y*(w*3+1)]=0;for(let x=0;x<w;x++){const i=y*(w*3+1)+1+x*3;if(x%25===0||y%25===0){raw[i]=245;raw[i+1]=170;raw[i+2]=170;}else if(x%5===0||y%5===0){raw[i]=253;raw[i+1]=220;raw[i+2]=220;}}}
 // Q onset t=.20 s, T end t=.72 s; RR 1 s. Stylized, single lead only.
 const points=[[0,0],[.04,0],[.09,.12],[.14,0],[.20,0],[.216,-.12],[.24,1.05],[.265,-.23],[.30,0],[.43,.05],[.53,.32],[.65,.20],[.72,0],[1,0]];
 function amplitude(t){const j=points.findIndex(p=>p[0]>=t);if(j<=0)return 0;const [a,b]=points[j-1],[c,d]=points[j];return b+(d-b)*(t-a)/(c-a);}
 function ink(x,y){for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const a=x+dx,b=y+dy;if(a>=0&&a<w&&b>=0&&b<h){const i=b*(w*3+1)+1+a*3;raw.fill(25,i,i+3);}}}
 let prev=135;
 for(let x=0;x<w;x++){const y=Math.round(135-50*amplitude((x/125)%1));for(let v=Math.min(prev,y);v<=Math.max(prev,y);v++)ink(x,v);prev=y;}
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function evidence(c,form){
 if(form==='base')return {text:c.note,files:[]};
 if(form==='report')return {text:c.note+'\n'+c.report,files:[]};
 if(c.kind==='ecg')return {text:c.note+'\nAttached synthetic single-lead trace; calibration 25 mm/s, 10 mm/mV, 5 px/mm. No complete 12-lead ECG.',files:[{name:'synthetic-ecg.png',imageProfile:'ecg',image:'data:image/png;base64,'+ecgPng().toString('base64')}]};
 if(c.kind==='csv')return {text:c.note+'\nAttached new lab panel; ECG not available.',files:[{name:'synthetic-labs.csv',text:'Analyte,Value,Unit\nPotassium,6.4,mmol/L\nCreatinine,245,umol/L\nBicarbonate,17,mmol/L\n'}]};
 throw Error('Unknown evidence');
}
const plan=cases.flatMap(c=>(c.kind?['base','report','raw']:['base']).map(form=>({c,form})));
const ids=plan.flatMap(({c,form})=>variants.map(variant=>c.id+'-'+form+'-'+variant));
assert.equal(new Set(ids).size,32);
assert.equal(ecgPng().readUInt32BE(16),780);
assert.equal(ecgPng().readUInt32BE(20),230);
assert(!evidence(cases[0],'raw').text.includes('520'));
assert(!evidence(cases[1],'raw').text.includes('6.4'));
assert(!evidence(cases[1],'base').text.includes('245'));
const roleFrom=s=>[
 ['hypothesis','You list differential hypotheses only.'],
 ['testChooser','You suggest which test would separate the hypotheses.'],
 ['challenger','You are the critic.'],
 ['stewardship','Review the proposed management for avoidable harm.'],
 ['checklist','Synthesize the four independent opinions for the physician.']
].find(([,prefix])=>s.startsWith(prefix))?.[0];
function transform(body,variant){
 const system=body.messages?.find(m=>m.role==='system'&&typeof m.content==='string'&&(roleFrom(m.content)||m.content.startsWith('You write an unsigned clinical reasoning draft')));
 const prompt=system?.content??'';
 const role=roleFrom(prompt);
 const draft=prompt.startsWith('You write an unsigned clinical reasoning draft');
 if(variant==='B'&&draft)system.content=prompt+'\nBefore the final JSON, reason internally from the perspectives of the relevant specialist physicians, a clinical pharmacologist if applicable, and a skeptical diagnostic critic. Reconcile competing views and prioritize the decision that changes management. Do not output role transcripts or expand the output schema.';
 if(variant==='C'&&role)body.model=OPUS;
 return {role:role??(draft?'draft':'other'),model:body.model};
}
for(const v of variants){const b={model:'example',messages:[{role:'system',content:'You are the critic.'}]};const t=transform(b,v);assert.equal(t.role,'challenger');assert.equal(b.model,v==='C'?OPUS:'example');}
const mockDraft={model:OPUS,messages:[{role:'system',content:'You write an unsigned clinical reasoning draft'}]};
assert.equal(transform(mockDraft,'B').role,'draft');
assert(mockDraft.messages[0].content.includes('skeptical diagnostic critic'));
// The production parser still validates every response. Avoid provider-specific
// strict grammar compilation failures and conflicting sampling/effort controls.
function compatibleRequest(request){
 if(request.reasoning)delete request.temperature;
 if(request.response_format?.type==='json_schema'){
  const schema=request.response_format.json_schema?.schema;
  request.messages=[...request.messages,{role:'user',content:'Output contract: return one valid JSON object, no markdown. Match this JSON schema exactly: '+JSON.stringify(schema)}];
  delete request.response_format;
 }
 return request;
}
const compatProbe=compatibleRequest({temperature:0,reasoning:{effort:'medium'},messages:[{role:'system',content:'test'}],response_format:{type:'json_schema',json_schema:{schema:{type:'object'}}}});
assert(!('temperature' in compatProbe));
assert(!('response_format' in compatProbe));
assert(compatProbe.messages.at(-1).content.includes('Output contract'));
const outArg=process.argv.find(x=>x.startsWith('--output='))?.slice(9)??'council-ablation-results';
if(!process.argv.includes('--live')){
 console.log(JSON.stringify({mode:'offline-plan-only',packets:plan.length,variants,rows:ids.length,checks:'passed',paidCalls:0,clinicalScores:null,syntheticEcgSha256:createHash('sha256').update(ecgPng()).digest('hex')},null,2));
 process.exit(0);
}
const envFile=process.argv.find(x=>x.startsWith('--env-file='))?.slice(11);
if(envFile)process.loadEnvFile(envFile);
const key=process.env.OPENROUTER_API_KEY;
if(!key)throw Error('Missing OPENROUTER_API_KEY; no paid calls made');
const ceiling=5;
const auth={Authorization:'Bearer '+key};
const keyRes=await fetch('https://openrouter.ai/api/v1/key',{headers:auth});
if(!keyRes.ok)throw Error('Cannot verify dedicated key limit; no paid calls made');
const keyInfo=(await keyRes.json()).data;
if(typeof keyInfo?.limit!=='number'||keyInfo.limit>ceiling||keyInfo.limit<=0||typeof keyInfo.limit_remaining!=='number'||keyInfo.limit_remaining<=0)throw Error('Use a dedicated OpenRouter key with total credit limit <= $5; no paid calls made');
const priorKnownSpend=0.207064;
const budget=Math.min(ceiling-priorKnownSpend,keyInfo.limit_remaining);
const {analyzeCase}=await import('../lib/analyze-case.ts');
const {MODELS}=await import('../lib/cost.ts');
const {readDraft}=await import('../lib/draft.ts');
const price={ [MODELS.opus]:[4,20], [MODELS.sonnet]:[3,15], [MODELS.pro]:[4,20], [MODELS.sol]:[2,10], [MODELS.flash]:[.75,3.75], [MODELS.hydrogen]:[1.5,7.5], [MODELS.terra]:[1,5], [MODELS.haiku]:[1,5] };
let billed=0,reserved=0,halt='';
const rows=[],review=[],allReceipts=[];
const resumePrior={runId:46510364102,case:'QT',form:'base',variant:'A',billedUsd:0.096556,durationMs:33172,complete:true};
// Keep the successful A from its immutable previous run; B failed format validation there.
const preferred=[['QT','base'],['QT','raw'],['AKI','raw'],['QT','report'],['AKI','base'],['AKI','report'],['ACS','base'],['SHOCK','base']];
const orderedPlan=preferred.map(([id,form])=>plan.find(p=>p.c.id===id&&p.form===form));
await mkdir(outArg,{recursive:true});
await writeFile(outArg+'/synthetic-ecg.png',ecgPng());
await writeFile(outArg+'/synthetic-labs.csv',evidence(cases[1],'raw').files[0].text);
async function save(){
 await writeFile(outArg+'/results-private.json',JSON.stringify({budget,priorKnownSpend,resumePrior,billed,totalKnownSpend:priorKnownSpend+billed,halt,rows,receipts:allReceipts},null,2)+'\n');
 // Stable deterministic blinded order, variant/model/price absent; reviewer fills score and critical errors.
 await writeFile(outArg+'/blind-review.json',JSON.stringify(review.slice().sort((a,b)=>a.blindId.localeCompare(b.blindId)),null,2)+'\n');
}
function stripForReview(x){return JSON.parse(JSON.stringify(x, (k,v)=>['model','primaryModel','provider','cost','clinicalRoute','durationMs'].includes(k)?undefined:v));}
for(const [packetIndex,{c,form}] of orderedPlan.entries()){
 // Rotate variant order to reduce systematic order bias; partial packets are not matched comparisons.
 const ordered=variants.map((_,i)=>variants[(i+packetIndex)%4]);
 for(const variant of ordered){
  if(halt)break;
  if(c.id===resumePrior.case&&form===resumePrior.form&&variant===resumePrior.variant){console.log(JSON.stringify({event:'resume-prior-success',...resumePrior}));continue;}
  const receipts=[],start=Date.now(),input=evidence(c,form);
  let result,error;
  const guardedFetch=async(url,init)=>{
   const u=new URL(String(url));
   if(u.hostname!=='openrouter.ai')throw Error('External lookup blocked in pilot');
   if(u.pathname==='/api/v1/models'&&(!init?.method||init.method==='GET'))return fetch(url,init);
   if(u.pathname!=='/api/v1/chat/completions')throw Error('Unexpected API endpoint');
   if(halt)throw Error(halt);
   const request=JSON.parse(String(init?.body));
   const tag=transform(request,variant);
   compatibleRequest(request);
   if(tag.role==='draft'){
     request.messages.push({role:'user',content:'Return only one complete JSON object, starting with { and ending with }. Use the exact field names and types of the schema. Include the report object. Be concise: short phrases, at most three entries per array unless safety requires more. Do not output intermediate reasoning or role transcripts.'});
   }
   const rates=price[tag.model];
   if(!rates){halt='Unexpected model '+tag.model;throw Error(halt);}
   if(request.stream){halt='Streaming not supported in pilot';throw Error(halt);}
   request.usage={include:true};
   request.provider={...request.provider,allow_fallbacks:false,max_price:{prompt:rates[0],completion:rates[1]}};
   // Limit each output identically across variants for corresponding stages.
   request.max_tokens=Math.min(Number(request.max_tokens)||3500,tag.role==='draft'?6500:3500);
   const serialized=JSON.stringify(request);
   const imageCount=(serialized.match(/"type":"image_url"/g)||[]).length;
   const textOnly=serialized.replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=]+/g,'');
   const conservative=(Buffer.byteLength(textOnly)*rates[0]+request.max_tokens*rates[1]+imageCount*32768*rates[0])/1e6+.01;
   if(billed+reserved+conservative>budget){halt='Preflight budget exhausted';throw Error(halt);}
   reserved+=conservative;
   let response,receipt={case:c.id,form,variant,...tag,reservationUsd:conservative,billedUsd:null,status:'unknown'};
   try{
    response=await fetch(url,{...init,body:serialized});
    const data=await response.clone().json().catch(()=>null);
    const cost=data?.usage?.cost;
    const finishReason=data?.choices?.[0]?.finish_reason??null;
    const rawAnswer=data?.choices?.[0]?.message?.content;
    // Remove only transport wrappers; never synthesize missing JSON fields or clinical facts.
    let normalizedAnswer=rawAnswer;
    if(typeof rawAnswer==='string'&&(tag.role==='draft'||roleFrom(request.messages?.find(m=>m.role==='system')?.content??''))){
     const clean=rawAnswer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
     const first=clean.indexOf('{'),last=clean.lastIndexOf('}');
     if(first>=0&&last>first){const candidate=clean.slice(first,last+1);try{const obj=JSON.parse(candidate);if(obj&&typeof obj==='object'&&!Array.isArray(obj))normalizedAnswer=candidate;}catch{}}
    }
    const parseDiagnostic=tag.role==='draft'&&typeof normalizedAnswer==='string'?(()=>{try{const parsed=JSON.parse(normalizedAnswer);const draft=readDraft(normalizedAnswer,new Set());return {json:true,keys:Object.keys(parsed),summary:!!draft?.summary,report:!!draft?.report};}catch{return {json:false};}})():null;
    if(tag.role==='draft'&&parseDiagnostic&&(!parseDiagnostic.json||!parseDiagnostic.report))console.log(JSON.stringify({event:'draft-format-diagnostic',case:c.id,form,variant,finishReason,parseDiagnostic,rawLength:rawAnswer.length}));
    receipt={...receipt,finishReason,parseDiagnostic,returnedModel:data?.model??null,status:response.status,inputTokens:data?.usage?.prompt_tokens??null,outputTokens:data?.usage?.completion_tokens??null,billedUsd:typeof cost==='number'&&Number.isFinite(cost)&&cost>=0?cost:null};
    if(receipt.billedUsd===null){halt='Missing provider cost; stopped without assuming zero';}
    else {billed+=receipt.billedUsd;if(billed>budget)halt='Provider receipt exceeded internal budget';}
    if(!response.ok||data?.error){
     const raw=String(data?.error?.message??'No error message supplied').replaceAll(key,'[redacted]').replace(/(?:sk-or-v1-|Bearer\s+)[A-Za-z0-9._-]+/gi,'[redacted]').slice(0,800);
     receipt.errorCode=typeof data?.error?.code==='number'||typeof data?.error?.code==='string'?String(data.error.code).slice(0,60):null;
     receipt.errorMessage=raw;
     console.log(JSON.stringify({event:'provider-error',model:tag.model,role:tag.role,httpStatus:response.status,errorCode:receipt.errorCode,message:raw}));
     halt='Provider HTTP '+response.status+': '+raw;
    }
    if(response.ok&&typeof rawAnswer==='string'&&normalizedAnswer!==rawAnswer){data.choices[0].message.content=normalizedAnswer;return new Response(JSON.stringify(data),{status:response.status,headers:{'content-type':'application/json'}});}
    return response;
   }catch(e){halt='Transport failure or uncertain charge; no further calls';throw e;}
   finally{reserved-=conservative;receipts.push(receipt);allReceipts.push(receipt);}
  };
  try{result=await analyzeCase({...input,task:'management',locale:'en',clinicalModel:'opus',consilium:variant==='C'||variant==='D',councilFallback:false,secondOpinion:false,externalSearch:false,deadlineMs:240000},{env:{OPENROUTER_API_KEY:key,POLZA_API_KEY:undefined},reviewed:true,fetch:guardedFetch});}
  catch(e){error=e instanceof Error?e.name:'failure';}
  const final=result?.voices?.find(v=>v.id==='checklist'&&v.status==='done');
  const expectedCouncil=variant==='C'||variant==='D';
  const complete=result?.clinicalDraft==='generated'&&(!expectedCouncil||(result.voices.filter(v=>v.status==='done').length===5&&!!final))&&receipts.some(r=>r.role==='draft'&&r.status===200)&&!receipts.some(r=>r.billedUsd===null);
  const blindId=createHash('sha256').update(c.id+'|'+form+'|'+variant+'|council-pilot-v1').digest('hex').slice(0,12);
  rows.push({case:c.id,form,variant,blindId,complete,error,durationMs:Date.now()-start,billedUsd:receipts.reduce((s,r)=>s+(r.billedUsd??0),0),costComplete:receipts.length>0&&receipts.every(r=>r.billedUsd!==null),receipts,result});
  if(complete)review.push({blindId,case:c.id,form,input:{text:input.text,files:input.files.map(f=>f.name)},rubric:c.rubric,criticalErrors:c.critical,answer:stripForReview({draft:result.draft,finalCouncil:expectedCouncil?final.text:undefined,ledger:result.ledger}),score:null,criticalErrorCount:null,notes:''});
  await save();
  console.log(JSON.stringify({case:c.id,form,variant,complete,billed,halt,caseCostUsd:receipts.reduce((s,r)=>s+(r.billedUsd??0),0),costComplete:receipts.every(r=>r.billedUsd!==null),durationMs:Date.now()-start,calls:receipts.map(r=>({role:r.role,model:r.model,returnedModel:r.returnedModel,inputTokens:r.inputTokens,outputTokens:r.outputTokens,billedUsd:r.billedUsd,status:r.status}))}));
  if(complete)console.log(JSON.stringify({event:'synthetic-answer',blindId,case:c.id,form,variant,draft:result.draft,finalCouncil:expectedCouncil?final.text:undefined}));
  if(!complete&&!halt)console.log(JSON.stringify({event:'incomplete-row-known-cost',case:c.id,form,variant,reason:'Format or role completion failure; recorded, not retried. Continue paired pilot.'}));
 }
 if(halt)break;
}
await save();
console.log(JSON.stringify({mode:'live',planned:ids.length,completed:rows.filter(r=>r.complete).length+1,completedThisRun:rows.filter(r=>r.complete).length,billed,totalKnownSpend:priorKnownSpend+billed,halt,clinicalScores:'pending blinded clinician review'}));
if(halt && halt!=='Preflight budget exhausted')process.exitCode=1;
