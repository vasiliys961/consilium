import test from 'node:test';import assert from 'node:assert/strict';import {compactContractSource} from './source-contract-test-utils.ts';
test('wiring normalization preserves gates, strings and execution order',()=>{
 assert.equal(compactContractSource('const ready = allowed && reviewed;'),compactContractSource('const ready=allowed&&reviewed;'));
 assert.notEqual(compactContractSource('const ready=allowed&&reviewed;'),compactContractSource('const ready=allowed||reviewed;'));
 assert.match(compactContractSource('const text = " A + B ";'),/" A \+ B "/);
 assert.notEqual(compactContractSource('approve();send();'),compactContractSource('send();approve();'));
 assert.match(compactContractSource('if (allowed) { setAuthorized(true); }'),/if\(allowed\)\{setAuthorized\(true\);\}/);
});
