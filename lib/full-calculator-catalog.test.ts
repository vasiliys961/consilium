import test from 'node:test';
import assert from 'node:assert/strict';
import {CALCULATORS,calculateClinical,calculationNote,type Calculator} from './clinical-calculators.ts';
import {UPSTREAM_CALCULATOR_IDS} from './calculators-integration.ts';
const run=(id:string,v:Record<string,string>)=>calculateClinical(id,v);
const close=(a:number,b:number,t=.001)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
function validInput(c:Calculator):Record<string,string>{
 const preferred:Record<string,number>={age:60,height:175,weight:70,actual:80,expectedWeight:70,qt:400,hr:60,sbp:120,dbp:80,cr:1,creat:1,serumCr:1,urineCr:100,serumNa:140,urineNa:20,na:140,cl:104,hco3:24,ph:7.4,pco2:40,glucose:100,insulin:10,pt:16,ptControl:12,bili:2,ca:9,alb:4,edv:120,esv:50,trVel:2,rap:5,ast:25,alt:25,platelets:200,total:200,hdl:50,tg:150,currentNa:120,targetNa:130,current:120,target:130,hours:24,gcs:15};
 const data:Record<string,string>={};
 for(const f of c.fields){if(f.kind==='date')data[f.id]='2026-01-01';else if(f.options)data[f.id]=(f.options.find(o=>o.value==='0')??f.options[0]).value;else data[f.id]=String(Math.max(f.min??0,Math.min(f.max??100000,preferred[f.id]??1)));}
 for(const k of ['eligible','fasting','lowRisk'])if(k in data)data[k]='yes';
 if('creatUnit' in data)data.creatUnit='mgdl';
 if(c.id==='homa')data.glucose='5';
 if(c.id==='mme'){data.drug='morphine';data.units='mgday';data.dose='10';}
 if(c.id==='freeWaterDeficit'){data.na='154';data.target='140';}
 if(c.id==='pecarn'){data.age='5';data.gcs='15';}
 return data;
}
test('every one of the 69 upstream entries is mapped exactly once; grouping retains every calculator',()=>{
 assert.equal(UPSTREAM_CALCULATOR_IDS.length,69);assert.equal(CALCULATORS.length,72);
 assert.equal(new Set(CALCULATORS.map(c=>c.id)).size,CALCULATORS.length);
 for(const id of UPSTREAM_CALCULATOR_IDS)assert.equal(CALCULATORS.filter(c=>c.upstreamId===id).length,1,id);
 const groups=new Map<string,Calculator[]>();for(const c of CALCULATORS)groups.set(c.category,[...(groups.get(c.category)??[]),c]);
 assert.equal([...groups.values()].flat().length,72);assert.ok(groups.size>=12);assert.ok(groups.has('Анестезиология и интенсивная терапия'));
 assert.deepEqual(CALCULATORS.filter(c=>c.external).map(c=>c.upstreamId).sort(),['ascvd','gupta']);
});
test('every local catalog entry evaluates complete bounded synthetic inputs without NaN or missing-field crashes',()=>{
 for(const c of CALCULATORS.filter(c=>!c.external)){
  let result;try{result=run(c.id,validInput(c));}catch(e){throw new Error(c.id+': '+String(e));}assert.ok(Number.isFinite(result.value),c.id);assert.equal(result.inputs.length,c.fields.length,c.id);assert.ok(result.source.startsWith('https://'),c.id);
 }
});
test('restored instruments have their full component counts and maxima',()=>{
 for(const [id,count,max] of [['phq9',9,27],['gad7',7,21],['nihss',15,42],['ciwa',10,67]] as const){
  const c=CALCULATORS.find(c=>c.id===id)!;assert.equal(c.fields.length,count);
  const input=Object.fromEntries(c.fields.map(f=>[f.id,String(Math.max(...f.options!.filter(o=>/^\d+$/.test(o.value)).map(o=>Number(o.value))))]));
  assert.equal(run(id,input).value,max,id);delete input[c.fields[0].id];assert.throws(()=>run(id,input),id);
 }
});
test('APACHE II covers all 12 acute physiology components and chronic/age factors; maximum 71',()=>{
 const v:Record<string,string>={temp:'4',map:'4',hr:'4',rr:'4',oxygen:'4',ph:'4',na:'4',k:'4',cr:'4',hct:'4',wbc:'4',gcs:'3',aki:'yes',age:'75',chronic:'5'};
 assert.equal(run('apache2',v).value,71);assert.equal(CALCULATORS.find(c=>c.id==='apache2')!.fields.length,15);
});
test('P-POSSUM uses all 18 components and its published logistic equation',()=>{
 const c=CALCULATORS.find(c=>c.id==='possum')!;assert.equal(c.fields.length,18);const result=run(c.id,Object.fromEntries(c.fields.map(f=>[f.id,'1'])));
 close(result.value,.222759,.00001);assert.match(result.interpretation!,/Physiology 12; operative severity 6/);
});
test('GRACE admission point reference vector is 209, not the inherited approximate table',()=>{
 assert.equal(run('grace',{age:'65',hr:'80',sbp:'120',cr:'1',killip:'20',arrest:'yes',st:'yes',markers:'yes'}).value,209);
});
test('water deficit remains liters, sodium rate has no invented safe classification, and opioid/steroid units are explicit',()=>{
 close(run('freeWaterDeficit',{weight:'70',tbw:'0.6',na:'154',target:'140'}).value,4.2);
 const rate=run('sodiumCorrectionRate',{current:'110',target:'118',hours:'24'});close(rate.value,1/3);assert.equal(rate.interpretation,undefined);
 assert.equal(run('mme',{drug:'hydromorphone',dose:'10',units:'mgday'}).value,50);
 assert.equal(run('mme',{drug:'fentanyl',dose:'25',units:'mcghr'}).value,60);
 assert.throws(()=>run('mme',{drug:'fentanyl',dose:'25',units:'mgday'}));
 assert.equal(run('steroidConversion',{from:'dexamethasone',to:'hydrocortisone',dose:'0.75'}).value,20);
});
test('Ballard retains all 12 components and reports the official maturity-table anchors/brackets',()=>{
 const c=CALCULATORS.find(c=>c.id==='ballard')!;assert.equal(c.fields.length,12);const v=Object.fromEntries(c.fields.map(f=>[f.id,'0']));
 assert.match(run(c.id,v).interpretation!,/24 weeks/);assert.match(run(c.id,{...v,posture:'1'}).interpretation!,/24–26 weeks/);
});
test('calendar date arithmetic preserves a real due date and rejects invalid dates',()=>{
 const result=run('pregnancyDueDate',{lmp:'2026-01-01'});assert.equal(result.displayValue,'2026-10-08');assert.match(calculationNote(result),/2026-10-08/);
 assert.throws(()=>run('pregnancyDueDate',{lmp:'2026-02-30'}));
});
test('full trauma algorithms refuse ineligible cases rather than excluding injury from unchecked inputs',()=>{
 for(const id of ['pecarn','canadianCT']){const c=CALCULATORS.find(c=>c.id===id)!;const v=validInput(c);assert.throws(()=>run(id,{...v,eligible:'no'}));}
 const c=CALCULATORS.find(c=>c.id==='pecarn')!;const v=validInput(c);assert.equal(run('pecarn',{...v,gcs:'14'}).value,2);
});
