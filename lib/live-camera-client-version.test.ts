import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMERA_CLIENT_REVISION,phoneInvitation} from './live-camera/client-version.ts';
test('new phone revision changes the document URL while the one-use secret stays in its fragment',()=>{
 const url=new URL(phoneInvitation('https://local.invalid:3247','one-use-secret','ru','https-frames'));
 assert.equal(url.pathname,'/live-camera/phone');assert.equal(url.searchParams.get('client'),CAMERA_CLIENT_REVISION);
 assert.equal(url.search.includes('one-use-secret'),false);assert.equal(new URLSearchParams(url.hash.slice(1)).get('invite'),'one-use-secret');
 assert.equal(new URLSearchParams(url.hash.slice(1)).get('transport'),'https-frames');
 assert.notEqual(url.pathname+url.search,'/live-camera/phone');
});
