import test from 'node:test';
import assert from 'node:assert/strict';
import {caseMedicationCandidates,mergeConfirmedMedications} from './case-medication-intake.ts';

test('intake offers explicit RU/EN medication sections without importing the next clinical section',()=>{
 assert.equal(caseMedicationCandidates('Жалобы: боль\nПрепараты: мовалис, клопидогрель\nАллергии: неизвестны'),'мовалис, клопидогрель');
 assert.equal(caseMedicationCandidates('Current medications:\n- Drug A 10 mg daily\n- Drug B\nAssessment: review'), 'Drug A 10 mg daily\nDrug B');
});
test('mentions and proposed or stopped medication sections are not silently classified as current therapy',()=>{
 for(const text of ['Previously took aspirin. Consider clopidogrel.','Предполагаемые препараты: мовалис','Отменённые препараты: аспирин','Препараты не принимает','Current medications:\nAllergies: penicillin'])assert.equal(caseMedicationCandidates(text),'');
});
test('physician confirmation preserves doses and adds candidates without deleting the saved list',()=>{
 assert.equal(mergeConfirmedMedications('Drug A 10 mg\nDrug B','drug a 10 mg\nDrug C'),'Drug A 10 mg\nDrug B\nDrug C');
 assert.equal(mergeConfirmedMedications('Drug A 10 mg','Drug A 20 mg'),'Drug A 10 mg\nDrug A 20 mg');
});
