import assert from 'node:assert/strict';
import test from 'node:test';
import {AudioConsentScopes} from './audio-consent.ts';
test('one explicit approval covers recording chunks and same-file retries, never another input',()=>{
  const scopes=new AudioConsentScopes(1000);
  assert.equal(scopes.claim('ticket','file:first',0),false);
  scopes.grant('ticket',0);assert.equal(scopes.claim('ticket','recording:one',1),true);
  assert.equal(scopes.allowed('recording:one',2),true);assert.equal(scopes.claim('ticket','recording:two',3),false);
  scopes.clear();scopes.grant('file-ticket',0);assert.equal(scopes.claim('file-ticket','file:first',1),true);
  assert.equal(scopes.allowed('file:first',5),true);assert.equal(scopes.claim('file-ticket','file:second',6),false);
  scopes.approve('file:second',6);assert.equal(scopes.allowed('file:second',7),true);
});
test('revocation, expiry and closing the panel invalidate approval without restoring it',()=>{
  const scopes=new AudioConsentScopes(100);
  scopes.grant('one',0);scopes.claim('one','recording:one',1);scopes.revoke('one');assert.equal(scopes.allowed('recording:one',2),false);
  scopes.grant('two',0);scopes.claim('two','file:one',1);assert.equal(scopes.allowed('file:one',101),false);assert.equal(scopes.claim('two','file:one',101),false);
  scopes.grant('three',1);scopes.claim('three','recording:three',2);scopes.revokeScope('recording:three');assert.equal(scopes.claim('three','recording:three',3),false);
  scopes.approve('file:last',0);scopes.clear();assert.equal(scopes.allowed('file:last',1),false);
});
