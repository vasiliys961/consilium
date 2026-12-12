import test from 'node:test';import assert from 'node:assert/strict';import {deflateRawSync} from 'node:zlib';
import {expandCaseBatch,CASE_BATCH_FILES} from './case-batch-intake.ts';
import {materialThumbnail,materialFileType} from './material-thumbnail.ts';
import {caseBatchText} from './case-batch-copy.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
function u16(value: number) {
  return [value & 255, (value >> 8) & 255];
}

function u32(value: number) {
  return [value & 255, (value >> 8) & 255, (value >> 16) & 255, (value >> 24) & 255];
}

function storedZip(entries: Array<{ name: string; data: Uint8Array; method?: number; compressed?: Uint8Array; flags?: number }>) {
  const parts: number[][] = [];
  const directory: number[][] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = [...new TextEncoder().encode(entry.name)];
    const method = entry.method ?? 0;
    const payload = [...(entry.compressed ?? entry.data)];
    const local = [
      0x50, 0x4b, 0x03, 0x04, 20, 0, ...(u16(entry.flags ?? 0)), method, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(payload.length), ...u32(entry.data.length), ...u16(name.length), 0, 0, ...name, ...payload,
    ];
    directory.push([
      0x50, 0x4b, 0x01, 0x02, 20, 0, 20, 0, ...(u16(entry.flags ?? 0)), method, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(payload.length), ...u32(entry.data.length), ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(offset), ...name,
    ]);
    parts.push(local);
    offset += local.length;
  }
  const central = directory.flat();
  const end = [
    0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, ...u16(entries.length), ...u16(entries.length),
    ...u32(central.length), ...u32(offset), 0, 0,
  ];
  return new Uint8Array([...parts.flat(), ...central, ...end]);
}

const text=(s:string)=>new TextEncoder().encode(s);
const zip=(entries:Parameters<typeof storedZip>[0])=>new File([new Uint8Array(storedZip(entries))],'synthetic.zip',{type:'application/zip'});
test('mixed ZIP expands selected local files with MIME, preserves DICOM series, and handles normal folder files',async()=>{
 const result=await expandCaseBatch([new File(['SYNTHETIC note'],'note.txt'),zip([{name:'scan/a.png',data:new Uint8Array([1,2,3])},{name:'lab.txt',data:text('SYNTHETIC lab')},{name:'__MACOSX/._scan',data:text('metadata')}])]);
 assert.equal(result.files.length,3);assert.equal(result.files[1].type,'image/png');assert.equal(await result.files[2].text(),'SYNTHETIC lab');assert.equal(result.issues[0].code,'hidden');
 const series=zip([{name:'series/a.dcm',data:text('synthetic dicom')},{name:'series/b.dcm',data:text('synthetic dicom2')}]);const kept=await expandCaseBatch([series]);assert.equal(kept.files[0],series);assert.equal(kept.files.length,1);
 const folder=new File(['x'],'same.txt');Object.defineProperty(folder,'webkitRelativePath',{value:'Folder/sub/same.txt'});assert.equal((await expandCaseBatch([folder])).files.length,1);
});
test('damaged/encrypted/nested archives and unsafe paths cannot silently become case evidence',async()=>{
 const result=await expandCaseBatch([new File(['bad zip'],'bad.zip'),zip([{name:'locked.txt',data:text('secret'),flags:1},{name:'nested.zip',data:text('not expanded')},{name:'../private.txt',data:text('no')},{name:'/absolute.txt',data:text('no')}])]);
 assert.equal(result.files.length,0);assert.deepEqual(result.issues.map(i=>i.code),['archive','unreadable','nested']);
 const bad=new File(['x'],'test.txt');Object.defineProperty(bad,'webkitRelativePath',{value:'../outside/test.txt'});assert.equal((await expandCaseBatch([bad])).issues[0].code,'path');
});
test('archive expansion bounds actual deflate output, total file count and aborts without a model',async()=>{
 const compressed=deflateRawSync(new Uint8Array(1024*1024).fill(42));const forged=zip([{name:'bomb.txt',data:new Uint8Array(1),method:8,compressed}]);assert.equal((await expandCaseBatch([forged])).issues[0].code,'unreadable');
 const many=await expandCaseBatch(Array.from({length:CASE_BATCH_FILES+1},(_,i)=>new File(['x'],i+'.txt')));assert.equal(many.files.length,CASE_BATCH_FILES);assert.equal(many.issues[0].code,'limit');
 const abort=new AbortController();abort.abort();await assert.rejects(expandCaseBatch([new File(['x'],'note.txt')],abort.signal));
});
test('thumbnails accept only available local images and labels exist for all ten languages',()=>{
 const data='data:image/png;base64,aGVsbG8=';assert.equal(materialThumbnail({name:'phone.png',image:data}),data);assert.equal(materialThumbnail({name:'pc.png',imageData:data}),data);assert.equal(materialThumbnail({name:'video.mp4',frames:[{image:data}]}),data);assert.equal(materialThumbnail({name:'external.png',image:'https://external.invalid/private.png'}),null);assert.equal(materialFileType('article.pdf'),'PDF');
 for(const locale of LIVE_LANGS)for(const key of ['folder','zip','hidden','path','limit','archive','unreadable','nested'] as const){const value=caseBatchText(locale,key);assert.ok(value.length);if(locale!=='ru')assert.doesNotMatch(value,/[а-яё]/i);}
});

test('Finder DICOM ZIP retains one series through persistence and the same Radiology route; mixed ZIP still expands',async()=>{
 const {materialRoute,storeOriginal,restoreMaterial}=await import('./material-routing.ts');const files=[{name:'series/a.dcm',data:text('SYNTHETIC DICOM A')},{name:'series/b.dcm',data:text('SYNTHETIC DICOM B')}];
 for(const members of [files,[...files,{name:'__MACOSX/series/._a.dcm',data:text('FINDER METADATA')},{name:'series/.DS_Store',data:text('FINDER')}]] ){
  const original=zip(members),batch=await expandCaseBatch([original]);assert.equal(batch.files.length,1);assert.equal(batch.files[0],original);
  const persisted=JSON.parse(JSON.stringify(await storeOriginal(batch.files[0])));assert.equal(materialRoute(persisted),'radiology');const restored=await restoreMaterial(persisted);assert.ok(restored);assert.deepEqual(new Uint8Array(await restored.arrayBuffer()),new Uint8Array(await original.arrayBuffer()));assert.equal((await expandCaseBatch([restored])).files.length,1);
 }
 assert.equal((await expandCaseBatch([zip([...files,{name:'notes.txt',data:text('SYNTHETIC')}])])).files.length,3);
 const {finderMetadata,dicomSeriesMembers}=await import('../packages/intake/archive-path.ts');assert.equal(finderMetadata('../__MACOSX/._a.dcm'),false);assert.equal(dicomSeriesMembers([{name:'../__MACOSX/._a.dcm'},{name:'a.dcm'}]),false);
});

test('the Radiology wrapper excludes Finder sidecars from actual viewer payload and source-key count',async()=>{
 const {radiologyDicomEntries}=await import('./radiology-source-selection.ts');
 const bytes=storedZip([{name:'series/a.dcm',data:text('SYNTHETIC DICOM')},{name:'series/._a.dcm',data:text('Finder metadata')},{name:'__MACOSX/series/._a.dcm',data:text('Finder metadata')},{name:'series/.DS_Store',data:text('Finder metadata')},{name:'.hidden/b.dcm',data:text('hidden') }]);
 const entries=radiologyDicomEntries(bytes);assert.deepEqual(entries.map(entry=>entry.name),['series/a.dcm']);assert.equal(entries.map(()=> 'source-key').length,1);const opened=await entries[0].open(1024);assert.ok(opened);assert.equal(new TextDecoder().decode(new Uint8Array(opened)),'SYNTHETIC DICOM');
});

test('saved module raster originals get local thumbnails without trusting file extensions or external URLs',()=>{
 const binary='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aoc8AAAAASUVORK5CYII=';
 assert.equal(materialThumbnail({name:'SYNTHETIC-export.png',binary}),'data:image/png;base64,'+binary);
 assert.equal(materialThumbnail({name:'SYNTHETIC-export.pdf',binary}),null);assert.equal(materialThumbnail({name:'SYNTHETIC-fake.png',binary:'not image bytes'}),null);assert.equal(materialThumbnail({name:'SYNTHETIC-fake.png',url:'https://example.com/private.png'}),null);
});
