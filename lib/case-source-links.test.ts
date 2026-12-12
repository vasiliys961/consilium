import test from 'node:test';
import assert from 'node:assert/strict';
import {caseSourceLinks} from './case-source-links.ts';
test('source display deduplicates repeated citations across replies and retains the preserved events',()=>{
 const events=[{text:'Source https://pubmed.ncbi.nlm.nih.gov/41343363/.'},{text:'Again https://pubmed.ncbi.nlm.nih.gov/41343363/\nAnother (https://example.org/guide).'}];
 const before=JSON.stringify(events);assert.deepEqual(caseSourceLinks(events),['https://pubmed.ncbi.nlm.nih.gov/41343363/','https://example.org/guide']);assert.equal(JSON.stringify(events),before);
});
