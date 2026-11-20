import test from 'node:test';
import assert from 'node:assert/strict';
import {newCase} from './casebook.ts';
import {localCaseCommand,matchingLocalCases} from './copilot-case-context.ts';

test('opening a numeric case never matches another number or a UUID substring',()=>{
 const first={...newCase(1),id:'11111111-1111-1111-1111-111111111111'};
 const twelve={...newCase(12),id:'12111111-1111-1111-1111-111111111111'};
 assert.deepEqual(matchingLocalCases(localCaseCommand('открой случай 1')!,[twelve,first]).map(value=>value.id),[first.id]);
 assert.deepEqual(matchingLocalCases('2',[twelve,first]),[]);
 assert.deepEqual(matchingLocalCases('12',[first,twelve]).map(value=>value.id),[twelve.id]);
 assert.deepEqual(matchingLocalCases('1',[{...first,deletedAt:first.created}]),[]);
});

test('full case identity wins over incidental text while ambiguous names remain explicit choices',()=>{
 const first={...newCase(),title:'Synthetic shared title'};
 const second={...newCase(),title:'Synthetic shared title '+first.id};
 assert.deepEqual(matchingLocalCases(first.id,[second,first]).map(value=>value.id),[first.id]);
 assert.equal(matchingLocalCases('shared title',[first,second]).length,2);
 assert.equal(matchingLocalCases('',[first,second]).length,0);
 assert.equal(localCaseCommand('open case Synthetic'),'Synthetic');
});
