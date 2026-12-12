import test from 'node:test';import assert from 'node:assert/strict';import 'fake-indexeddb/auto';
import {EXTENSION_KINDS,EXTENSION_TEMPLATES,type ExtensionKind,type ExtensionState} from '../packages/protocol-extension/catalog.ts';
import {protocolLayout,readProtocolLayout,applyProtocolLayout,defaultProtocolLayout,supportsProtocolLayout} from '../packages/protocol-extension/layout.ts';
import {applyGeneratedExtension,restoreExtensionVersion} from '../packages/protocol-extension/versions.ts';
import {protocolLayoutCopy} from '../packages/protocol-extension/layout-copy.ts';import {extensionHeading} from '../packages/protocol-extension/headings.ts';
import {protocolText,type ProtocolDocument} from '../packages/protocol/document.ts';import {LIVE_LANGS} from './live-camera/copy.ts';
import {savePersonalProtocolLayout,readPersonalProtocolLayouts} from './personal-protocol-layouts.ts';
import {readVaultCaseById,readVaultDraftVersioned,writeVaultDraftVersioned} from './local-vault.ts';import {saveExtendedProtocol} from './protocol-extension-store.ts';
const fixture=(kind:ExtensionKind='initial',locale:ProtocolDocument['locale']='en'):ProtocolDocument=>({id:crypto.randomUUID(),created:'2026-12-12T00:00:00Z',kind:'encounter',extensionKind:kind,extensionVersion:1,locale,sourceSnapshot:'SYNTHETIC PRIVATE SOURCE — NOT A TEMPLATE',sections:EXTENSION_TEMPLATES[kind].map((id,index)=>({id,title:extensionHeading(locale,id),text:'SYNTHETIC PATIENT TEXT '+id+'; Q 5 mg is a proposal, allergy unknown.',sourceIds:['N'+(index+1)]}))});
test('all fourteen kinds and ten languages preserve every section text, unit and evidence ID when headings and order change',()=>{
 for(const kind of EXTENSION_KINDS)for(const locale of LIVE_LANGS){const original=fixture(kind,locale),before=structuredClone(original),layout=protocolLayout(original,'SYNTHETIC structure')!;layout.sections.reverse();layout.sections[0].title='SYNTHETIC custom heading';
 const changed=applyProtocolLayout(original,layout);assert.deepEqual(original,before);assert.deepEqual(changed.sections.map(s=>s.id),layout.sections.map(s=>s.id));assert.equal(changed.sections[0].title,'SYNTHETIC custom heading');assert.equal(changed.sourceSnapshot,original.sourceSnapshot);
 for(const section of changed.sections){const old=original.sections.find(s=>s.id===section.id)!;assert.equal(section.text,old.text);assert.deepEqual(section.sourceIds,old.sourceIds);}
 assert.deepEqual(defaultProtocolLayout(changed).sections,original.sections);assert.doesNotMatch(JSON.stringify(layout),/PATIENT TEXT|PRIVATE SOURCE|sourceIds|5 mg/);
 }
});
test('incompatible, duplicate and incomplete structures cannot drop or misbind sections; an empty editable heading remains recoverable',()=>{
 const original=fixture(),layout=protocolLayout(original,'SYNTHETIC')!;
 for(const broken of [{...layout,sections:layout.sections.slice(1)},{...layout,sections:[layout.sections[0],...layout.sections.slice(0,-1)]},{...layout,kind:'referral'},{...layout,locale:'ru'},{...layout,sections:layout.sections.map((s,i)=>i===0?{...s,title:''}:s)}])assert.throws(()=>applyProtocolLayout(original,broken));
 assert.equal(readProtocolLayout({...layout,name:'hidden\nheading'}),null);const blank={...original,sections:original.sections.map((s,i)=>i===0?{...s,title:''}:s)};assert.equal(supportsProtocolLayout(blank),true);assert.equal(protocolLayout(blank,'SYNTHETIC'),null);assert.deepEqual(defaultProtocolLayout(blank).sections,original.sections);
 assert.equal(supportsProtocolLayout({...original,sections:original.sections.slice(0,1)}),false);
});
test('successful mocked generation keeps the personal layout by stable section ID while archiving the physician draft',()=>{
 const before=fixture(),layout=protocolLayout(before,'SYNTHETIC')!;layout.sections.reverse();layout.sections[0].title='SYNTHETIC my heading';const current:ExtensionState={version:1,kind:'initial',locale:'en',notes:'SYNTHETIC notes',transcript:'No drug prescribed',document:applyProtocolLayout(before,layout)};
 const generated=fixture();generated.sections=generated.sections.map(s=>({...s,text:'SYNTHETIC MOCKED NEW TEXT '+s.id,sourceIds:['T1']}));const result=applyGeneratedExtension(current,{document:generated},'SYNTHETIC reviewed source');
 assert.deepEqual(result.document.sections.map(s=>({id:s.id,title:s.title})),layout.sections);for(const section of result.document.sections){assert.equal(section.text,'SYNTHETIC MOCKED NEW TEXT '+section.id);assert.deepEqual(section.sourceIds,['T1']);}assert.equal(result.document.edited,generated.edited);assert.deepEqual(result.previousVersions?.[0].document,current.document);assert.equal(result.document.id,before.id);assert.equal(result.document.extensionSource?.generatedFrom,'SYNTHETIC reviewed source');
});
test('personal layouts persist through the existing vault without patient text, merge concurrent saves and remain separated by language/type',async()=>{
 const original=fixture(),first=protocolLayout(original,'SYNTHETIC First')!,second=protocolLayout(original,'SYNTHETIC Second')!;
 await Promise.all([savePersonalProtocolLayout(first),savePersonalProtocolLayout(second)]);let stored=await readPersonalProtocolLayouts('initial','en');assert.equal(stored.length,2);assert.deepEqual(new Set(stored.map(item=>item.name)),new Set([first.name,second.name]));
 await savePersonalProtocolLayout({...first,name:'synthetic first',sections:[...first.sections].reverse()});stored=await readPersonalProtocolLayouts('initial','en');assert.equal(stored.length,2);assert.equal(stored[0].name,'synthetic first');assert.equal(stored[0].sections[0].id,first.sections.at(-1)!.id);
 assert.deepEqual(await readPersonalProtocolLayouts('initial','ru'),[]);assert.deepEqual(await readPersonalProtocolLayouts('referral','en'),[]);
 const raw=await readVaultDraftVersioned('protocol-personal-layouts:v1:'+JSON.stringify(['initial','en']));assert.doesNotMatch(JSON.stringify(raw.value),/PATIENT TEXT|PRIVATE SOURCE|sourceIds|5 mg/);
});
test('personal section order and titles survive case save/reopen/export without carrying text into another document',async()=>{
 const original=fixture('referral'),layout=protocolLayout(original,'SYNTHETIC <layout>')!;layout.sections.reverse();layout.sections[0].title='SYNTHETIC <custom> & heading';const changed=applyProtocolLayout(original,layout),saved=await saveExtendedProtocol('',changed);await saveExtendedProtocol(saved.id,changed);
 const reopened=(await readVaultCaseById(saved.id))!.protocols![0];assert.deepEqual(reopened.sections,changed.sections);assert.equal((await readVaultCaseById(saved.id))!.protocols!.length,1);assert.ok(protocolText(reopened).startsWith(layout.sections[0].title));
 const next=fixture('referral');next.sections=next.sections.map(s=>({...s,text:''}));assert.ok(applyProtocolLayout(next,layout).sections.every(s=>s.text===''));assert.doesNotMatch(JSON.stringify(protocolLayout(changed,'Reusable')),/PATIENT TEXT|PRIVATE SOURCE/);
});
test('personal-layout controls have deterministic copy in every supported language',()=>{for(const locale of LIVE_LANGS)for(const key of ['title','hint','name','choose','save','reset','heading','up','down','saved','error','limit'] as const){assert.ok(protocolLayoutCopy(locale,key));if(locale!=='ru')assert.doesNotMatch(protocolLayoutCopy(locale,key),/[а-яё]/i);}});

test('layout limits and damaged collections fail without evicting or overwriting saved structures',async()=>{
 const original=fixture('discharge','zh-CN');for(let index=0;index<16;index++)await savePersonalProtocolLayout(protocolLayout(original,'SYNTHETIC '+index)!);
 await assert.rejects(savePersonalProtocolLayout(protocolLayout(original,'SYNTHETIC seventeenth')!),/protocol_layout_limit/);assert.equal((await readPersonalProtocolLayouts('discharge','zh-CN')).length,16);
 const key='protocol-personal-layouts:v1:'+JSON.stringify(['education','en']);await writeVaultDraftVersioned(key,{version:99,items:['SYNTHETIC unknown future schema']},undefined);
 await assert.rejects(savePersonalProtocolLayout(protocolLayout(fixture('education'),'SYNTHETIC')!),/invalid_protocol_layout_collection/);assert.deepEqual((await readVaultDraftVersioned(key)).value,{version:99,items:['SYNTHETIC unknown future schema']});
});

test('later template updates and inserted source lines cannot retroactively change a saved document or restored version',async()=>{
 const original=fixture('addendum');original.sourceSnapshot='Physician notes:\n[N1] SYNTHETIC original line\n[N2] SYNTHETIC second line';original.sections[0].sourceIds=['N1'];
 const layout=protocolLayout(original,'SYNTHETIC fixed structure')!;layout.sections.reverse();layout.sections[0].title='SYNTHETIC original heading';const document=applyProtocolLayout(original,layout),saved=await saveExtendedProtocol('',document);
 await savePersonalProtocolLayout({...layout,sections:layout.sections.map(s=>({...s,title:'SYNTHETIC later template heading'}))});
 const reopened=(await readVaultCaseById(saved.id))!.protocols![0];assert.deepEqual(reopened.sections,document.sections);assert.equal(reopened.sourceSnapshot,original.sourceSnapshot);
 const current:ExtensionState={version:1,kind:'addendum',locale:'en',notes:'SYNTHETIC inserted first line\nSYNTHETIC original line',transcript:'',document:reopened};assert.match(current.document.sourceSnapshot!,/\[N1\] SYNTHETIC original line/);assert.doesNotMatch(current.document.sourceSnapshot!,/inserted first line/);
 const generated={...fixture('addendum'),sourceSnapshot:'Physician notes:\n[N1] SYNTHETIC newly reviewed line'};const next=applyGeneratedExtension(current,{document:generated},'SYNTHETIC reviewed current source');const restored=restoreExtensionVersion(next,0);
 assert.deepEqual(restored.document.sections,document.sections);assert.equal(restored.document.sourceSnapshot,original.sourceSnapshot);assert.equal(restored.notes,current.notes);assert.match(next.document.sourceSnapshot!,/newly reviewed line/);
 const legacy={...document,sourceSnapshot:undefined};assert.equal(applyProtocolLayout(legacy,layout).sourceSnapshot,undefined);
});
