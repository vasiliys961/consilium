import test from 'node:test';
import assert from 'node:assert/strict';
import {CALCULATORS,calculateClinical,calculationNote} from './clinical-calculators.ts';
const calc=(id:string,v:Record<string,string>)=>calculateClinical(id,v).value;
const close=(actual:number,expected:number,tolerance=.01)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' != '+expected);
test('independent numeric reference vectors and unit conversions',()=>{
 close(calc('bmi',{height:'175',weight:'70'}),22.857);
 close(calc('bsa',{height:'180',weight:'80'}),2);
 close(calc('map',{sbp:'120',dbp:'80'}),93.333);
 for(const id of ['qtc-bazett','qtc-fridericia'])close(calc(id,{qt:'400',hr:'60'}),400);
 close(calc('qtc-bazett',{qt:'400',hr:'120'}),565.685);
 close(calc('qtc-fridericia',{qt:'400',hr:'120'}),503.968);
 close(calc('egfr',{age:'60',sex:'male',creat:'1',creatUnit:'mgdl'}),86.2,.1);
 close(calc('egfr',{age:'60',sex:'female',creat:'1',creatUnit:'mgdl'}),64.5,.1);
 close(calc('egfr',{age:'60',sex:'male',creat:'88,4',creatUnit:'umol'}),calc('egfr',{age:'60',sex:'male',creat:'1',creatUnit:'mgdl'}));
 close(calc('crcl',{age:'60',sex:'male',weight:'72',weightBasis:'actual',creat:'1',creatUnit:'mgdl'}),80);
 close(calc('crcl',{age:'60',sex:'female',weight:'72',weightBasis:'ideal',creat:'88.4',creatUnit:'umol'}),68);
});
test('unknown, invalid and pediatric renal inputs cannot silently become normal',()=>{
 for(const id of CALCULATORS.map(c=>c.id))assert.throws(()=>calc(id,{}),id);
 for(const value of ['','-1','NaN','Infinity','1e2','0'])assert.throws(()=>calc('bmi',{height:value,weight:'70'}));
 assert.throws(()=>calc('egfr',{age:'17',sex:'male',creat:'1',creatUnit:'mgdl'}));
 assert.throws(()=>calc('egfr',{age:'60',sex:'',creat:'1',creatUnit:'mgdl'}));
 assert.throws(()=>calc('map',{sbp:'80',dbp:'120'}));
 assert.throws(()=>calc('egfr',{age:'60',sex:'male',creat:'88.4',creatUnit:'mgdl'}));
});
test('all calculation branches use normalized input values',()=>{
 close(calc('egfr',{age:' 60 ',sex:'female ',creat:' 1 ',creatUnit:'mgdl '}),64.5,.1);
});
test('CURB65 thresholds are strict and urea uses mmol/L; CRB65 omits urea',()=>{
 const base={age:'64',confusion:'no',rr:'29',sbp:'90',dbp:'61',urea:'7'};
 assert.equal(calc('curb65',base),0);
 assert.equal(calc('curb65',{...base,age:'65',confusion:'yes',rr:'30',sbp:'89',dbp:'60',urea:'7.01'}),5);
 assert.equal(calc('curb65',{...base,dbp:'60'}),1);
 assert.equal(calc('crb65',{...base,age:'65',confusion:'yes',rr:'30',sbp:'89',dbp:'60'}),4);
 assert.throws(()=>calc('curb65',{...base,confusion:''}));
});
test('Wells PE never subtracts an alternative-diagnosis score; exact two-level cutoff',()=>{
 const no={dvt:'no',peLikely:'no',tachy:'no',immob:'no',prior:'no',hemoptysis:'no',cancer:'no'};
 assert.equal(calc('wells-pe',no),0);
 assert.equal(calc('wells-pe',{...no,peLikely:'yes'}),3);
 assert.match(calculateClinical('wells-pe',{...no,dvt:'yes',cancer:'yes'}).interpretation!,/≤4/);
 assert.match(calculateClinical('wells-pe',{...no,dvt:'yes',prior:'yes'}).interpretation!,/>4/);
 assert.equal(calc('wells-pe',Object.fromEntries(Object.keys(no).map(k=>[k,'yes']))),12.5);
});
test('AF score versions and age boundaries are distinct',()=>{
 const no={chf:'no',ht:'no',dm:'no',stroke:'no',vascular:'no',sex:'female',age:'64'};
 for(const [age,score] of [['64',0],['65',1],['74',1],['75',2]] as const)assert.equal(calc('cha2ds2va',{...no,age}),score);
 assert.equal(calc('cha2ds2vasc',no),1);
 assert.equal(calc('cha2ds2va',{...no,age:'75',chf:'yes',ht:'yes',dm:'yes',stroke:'yes',vascular:'yes'}),8);
});
test('GCS retains component provenance and refuses NT total; records include inputs, version and source',()=>{
 const result=calculateClinical('gcs',{eyes:'4',verbal:'5',motor:'6'});assert.equal(result.value,15);assert.equal(result.inputs.length,3);
 assert.equal(calc('gcs',{eyes:'1',verbal:'1',motor:'1'}),3);
 assert.throws(()=>calc('gcs',{eyes:'4',verbal:'nt',motor:'6'}),/NT/);
 const note=calculationNote(result);for(const item of ['2026-11-23.1','E + V + M','glasgowcomascale.org'])assert.ok(note.includes(item));
});
