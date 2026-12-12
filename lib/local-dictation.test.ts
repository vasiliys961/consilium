import test from 'node:test';import assert from 'node:assert/strict';import {insertLocalDictation,audioHasSignal} from './local-dictation.ts';
test('local dictation inserts at cursor without replacing existing text, and appends if the draft changed',()=>{assert.equal(insertLocalDictation('Before after','new','Before after',7),'Before new after');assert.equal(insertLocalDictation('edited draft','new','old',0),'edited draft new');assert.equal(insertLocalDictation('keep','  ','keep',0),'keep');});

test('synthetic silence and invalid audio never enter transcription',()=>{assert.equal(audioHasSignal(new Float32Array(16000)),false);assert.equal(audioHasSignal(new Float32Array([NaN])),false);assert.equal(audioHasSignal(Float32Array.from({length:16000},(_,i)=>0.1*Math.sin(i/8))),true);});
