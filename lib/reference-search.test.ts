import test from 'node:test';
import assert from 'node:assert/strict';
import {searchReferences} from './reference-search.ts';
import {validReference,uniqueReferences,referenceEventId} from './reference-types.ts';
const card=(url='https://pubmed.ncbi.nlm.nih.gov/123/')=>validReference({title:'Synthetic study',url,source:'pubmed',doi:'10.1/test',pmid:'123'})!;
test('reference links reject executable URLs, local targets and embedded credentials',()=>{
 for(const url of ['javascript:alert(1)','data:text/html,x','https://localhost/x','https://127.0.0.1/x','https://user:pass@example.com/x'])assert.equal(validReference({title:'test',url,source:'manual'}),null);
 assert.ok(card());assert.equal(uniqueReferences([card(),{...card('https://doi.org/10.1/test'),source:'europepmc'}]).length,1);
});
test('PubMed queries preserve selected topic and resolve metadata without a model',async()=>{
 const calls:string[]=[];const result=await searchReferences('pleuritis','pubmed',async input=>{const u=new URL(String(input));calls.push(u.hostname);assert.equal(u.hostname,'eutils.ncbi.nlm.nih.gov');
 if(u.pathname.includes('esearch')){assert.equal(u.searchParams.get('term'),'pleuritis');return Response.json({esearchresult:{idlist:['123']}});}
 return Response.json({result:{'123':{title:'Synthetic pleuritis paper',pubdate:'2026 Nov',articleids:[{idtype:'doi',value:'10.1/test'}]}}});});
 assert.equal(result.results.length,1);assert.deepEqual(result.failures,[]);assert.equal(calls.length,2);assert.equal(result.results[0].pmid,'123');
});
test('one failed database does not erase successful results or pretend to be no publications',async()=>{
 const result=await searchReferences('synthetic topic','all',async input=>{const u=new URL(String(input));if(u.hostname==='www.ebi.ac.uk')return Response.json({resultList:{result:[{title:'Synthetic evidence',pmid:'123',pubYear:'2026'}]}});return new Response('unavailable',{status:503});});
 assert.equal(result.results.length,1);assert.ok(result.failures.includes('doaj'));assert.ok(!result.failures.includes('europepmc'));
});
test('arXiv is parsed as preprint metadata; no DTD or executable result links',async()=>{
 const result=await searchReferences('test','arxiv',async()=>new Response('<feed><entry><id>http://arxiv.org/abs/2611.12345</id><title>Test &amp; data</title><published>2026-11-01</published></entry></feed>'));
 assert.equal(result.results[0].title,'Test & data');assert.equal(result.results[0].preprint,true);assert.equal(result.results[0].year,'2026');
 const bad=await searchReferences('test','arxiv',async()=>new Response('<!DOCTYPE feed [<!ENTITY x "bad">]><feed/>'));assert.deepEqual(bad.failures,['arxiv']);
});
test('case reference identity is bounded, stable and independent of URL punctuation',async()=>{
 const a=await referenceEventId(card()),b=await referenceEventId({...card(),url:'https://doi.org/10.1/test'});assert.equal(a,b);assert.match(a,/^reference-[a-f0-9]{64}$/);
});
