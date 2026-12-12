import test from 'node:test';
import assert from 'node:assert/strict';
import {medicationReviewFacts,type MedicationReviewDetails} from './medication-review-facts.ts';

const base:MedicationReviewDetails={stopped:'Stopped drug',alternatives:'Alternative A\nAlternative B',context:{},allergyStatus:'unknown',allergenNames:'',pregnancyStatus:'unknown'};
test('both medication review routes retain confirmed allergy, pregnancy and safety measurements',()=>{
 const details:MedicationReviewDetails={...base,context:{egfr:42,potassium:5.3,ageYears:68,qtcMs:510,activeBleeding:true,decompensatedCirrhosis:true,severeHepaticImpairment:true},allergyStatus:'confirmed',allergenNames:'amoxicillin',pregnancyStatus:'pregnant'};
 const facts=medicationReviewFacts(details);
 assert.equal(facts.allergyStatus,'confirmed');assert.equal(facts.allergenNames,'amoxicillin');assert.equal(facts.pregnancyStatus,'pregnant');
 assert.equal(facts.ageYears,68);assert.equal(facts.qtcMs,510);assert.equal(facts.activeBleeding,true);
 assert.equal(facts.egfr,42);assert.equal(facts.potassium,5.3);assert.equal(facts.decompensatedCirrhosis,true);assert.equal(facts.severeHepaticImpairment,true);
 assert.equal(details.stopped,'Stopped drug');assert.equal(details.alternatives,'Alternative A\nAlternative B');
});
test('unknown patient factors remain unknown and unset measurements never become normal values',()=>{
 const facts=medicationReviewFacts(base);
 assert.equal(facts.allergyStatus,'unknown');assert.equal(facts.pregnancyStatus,'unknown');
 for(const key of ['egfr','potassium','ageYears','qtcMs'] as const)assert.equal(facts[key],null);
 assert.match(facts.interpretation,/not a documented negative/);
 assert.equal(medicationReviewFacts({...base,allergyStatus:'none_reported',pregnancyStatus:'not_applicable'}).allergyStatus,'none_reported');
});
