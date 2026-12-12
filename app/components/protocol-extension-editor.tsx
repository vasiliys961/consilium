'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {readCases,caseTitle,protocolSource,type ClinicalCase} from '@/lib/casebook';
import {saveExtendedProtocol} from '@/lib/protocol-extension-store';
import {useWorkspaceLanguage} from './workspace-language';
import {useCaseSessionGuard} from './case-session-guard';
import {useProtocolExtensionDraft} from './use-protocol-extension-draft';
import {ProtocolExtensionAudio} from './protocol-extension-audio';
import {ProtocolLayoutEditor} from './protocol-layout-editor';
import {NativeProtocolPrint} from './native-protocol-print';
import {downloadDocx} from '@/lib/download-docx';
import {reviewBeforeSending} from '@/lib/privacy-client';
import {WORKSPACE_LANGUAGES,type WorkspaceLanguage} from '@/lib/workspace-i18n';
import {EXTENSION_KINDS,EXTENSION_COMMON_KINDS,EXTENSION_TEMPLATES,extensionKind,extensionSource,extensionDraftKey,type ExtensionKind,type ExtensionState} from '@/packages/protocol-extension/catalog';
import {applyGeneratedExtension,restoreExtensionVersion} from '@/packages/protocol-extension/versions';
import {extensionCopy} from '@/packages/protocol-extension/copy';
import {extensionHeading} from '@/packages/protocol-extension/headings';
import {protocolText,type ProtocolDocument} from '@/packages/protocol/document';
import styles from './protocol-extension-editor.module.css';

export function ProtocolExtensionEditor(){
 const query=useSearchParams(),router=useRouter(),{language,setLanguage,t}=useWorkspaceLanguage();
 const caseId=query.get('case')??'',documentId=query.get('document')??'',mode=extensionKind(query.get('mode'))?query.get('mode') as ExtensionKind:'initial',locale=WORKSPACE_LANGUAGES.find(item=>item.code===query.get('locale'))?.code??language;
 const c=(key:Parameters<typeof extensionCopy>[1])=>extensionCopy(locale,key);
 const [cases,setCases]=useState<ClinicalCase[]>([]),[destination,setDestination]=useState(caseId),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[audioBusy,setAudioBusy]=useState(false),[notice,setNotice]=useState(''),[print,setPrint]=useState(false);
 const abort=useRef<AbortController>(),action=useRef(false),generation=useRef(0);
 useCaseSessionGuard(caseId);
 const key=extensionDraftKey(mode,locale,caseId,documentId);
 const draft=useProtocolExtensionDraft(key,async()=>{
  const values=await readCases();setCases(values);const owner=values.find(item=>item.id===caseId),saved=documentId?owner?.protocols?.find(note=>note.id===documentId&&note.extensionKind===mode&&note.locale===locale):undefined;
  if(documentId&&!saved)throw Error('document_not_found');
  const doc:ProtocolDocument=saved??{id:crypto.randomUUID(),created:new Date().toISOString(),kind:'encounter',locale,extensionKind:mode,extensionVersion:1,presentation:'formal',sections:EXTENSION_TEMPLATES[mode].map(id=>({id,title:extensionHeading(locale,id),text:'',sourceIds:[]}))};
  return {version:1,kind:mode,locale,notes:saved?.extensionSource?.notes??'',transcript:saved?.extensionSource?.transcript??'',generatedFrom:saved?.extensionSource?.generatedFrom,document:doc};
 });
 const value=draft.value,current=cases.find(item=>item.id===caseId),closed=Boolean(caseId&&current&&(current.status!=='active'||current.deletedAt));
 useEffect(()=>{void readCases().then(setCases).catch(()=>setNotice(c('error')));},[caseId,key]);
 useEffect(()=>{setDestination(caseId);setNotice('');generation.current++;return()=>{generation.current++;abort.current?.abort();};},[key]);
 function change(patch:Partial<ExtensionState>){draft.setValue(old=>old&&({...old,...patch}));setNotice('');}
 function editSection(index:number,text:string){if(!value)return;change({document:{...value.document,edited:true,sections:value.document.sections.map((section,i)=>i===index?{...section,text}:section)}});}
 async function navigate(nextMode:ExtensionKind=mode,nextLocale:WorkspaceLanguage=locale){if(busy||saving||audioBusy)return;try{await draft.flush();const p=new URLSearchParams(query.toString());p.set('mode',nextMode);p.set('locale',nextLocale);p.delete('document');setLanguage(nextLocale);router.push('/protocol/extended?'+p);}catch{setNotice(c('error'));}}
 async function generate(){
  if(!value||busy||saving||audioBusy||closed||action.current)return;let source:string;try{source=extensionSource(value);if(!source.trim())return;}catch{setNotice(c('error'));return;}
  action.current=true;const request=new AbortController(),version=++generation.current,snapshot=value;abort.current=request;setBusy(true);setNotice('');
  try{await draft.flush();const approved=await reviewBeforeSending({text:source,locale,externalSearch:false},'protocol-document',request.signal);request.signal.throwIfAborted();const response=await fetch('/api/protocol/extended',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:mode,locale,source:approved.text,privacyReview:approved}),signal:request.signal});const result=await response.json();request.signal.throwIfAborted();if(!response.ok||!result.document?.sections?.length)throw Error('generation');if(version!==generation.current)return;
   draft.setValue(applyGeneratedExtension(snapshot,{document:result.document,usage:result.usage},source));setNotice('');
  }catch(error){if(version===generation.current)setNotice(c(request.signal.aborted||error instanceof Error&&error.name==='AbortError'?'cancelled':'error'));}
  finally{if(version===generation.current){action.current=false;abort.current=undefined;setBusy(false);}}
 }
 function cancel(){abort.current?.abort();}
 async function save(create=false,returnAfter=false){if(!value||busy||saving||audioBusy||closed||action.current||(!create&&!destination))return;action.current=true;setSaving(true);setNotice('');try{await draft.flush();const document={...value.document,edited:true,extensionSource:{notes:value.notes,transcript:value.transcript,generatedFrom:value.generatedFrom}};const saved=await saveExtendedProtocol(create?'':destination,document,value.previousVersions);setCases(old=>[saved,...old.filter(item=>item.id!==saved.id)]);setDestination(saved.id);setNotice(c('saved'));if(returnAfter)router.push('/workspace?case='+encodeURIComponent(saved.id)+'#saved-results');}catch{setNotice(c('error'));}finally{action.current=false;setSaving(false);}}
 function download(){if(!value)return;const text=exportText(value.document),url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='protocol-'+mode+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function exportText(document:ProtocolDocument){return c(mode)+'\n'+c('draft')+'\n\n'+protocolText(document);}
 const hasDocument=Boolean(value?.document.sections.some(section=>section.text.trim())),hasSource=Boolean(value&&(value.notes.trim()||value.transcript.trim())),disabled=busy||saving||audioBusy||closed;
 let stale=false;if(value?.generatedFrom)try{stale=value.generatedFrom!==extensionSource(value);}catch{stale=true;}
 const exportTitle=c(mode)+' · '+c('unsigned');
 const classic='/protocol/case?'+new URLSearchParams({edition:locale==='ru'?'ru':'en',locale,...(caseId?{case:caseId,returnCase:caseId}:{})});
 const destinationPicker=<label>{c('case')}<select disabled={disabled} value={destination} onChange={event=>setDestination(event.target.value)}><option value="">{c('standalone')}</option>{cases.filter(item=>item.status==='active'&&!item.deletedAt).map(item=><option key={item.id} value={item.id}>{caseTitle(item,item.id.slice(0,8))}</option>)}</select></label>;
 return <main className={styles.root} dir={locale==='ar'?'rtl':'ltr'}>
  <header><h1>{c('title')}</h1><label className={styles.language}>{c('language')}<select aria-label={c('language')} value={locale} disabled={disabled} onChange={event=>void navigate(mode,event.target.value as WorkspaceLanguage)}>{WORKSPACE_LANGUAGES.map(item=><option key={item.code} value={item.code}>{item.code.toUpperCase()}</option>)}</select></label><Link href={classic}>{c('classic')}</Link></header>
  <label className={styles.kind}>{c('kind')}<select aria-label={c('kind')} value={mode} disabled={disabled||!draft.ready} onChange={event=>void navigate(event.target.value as ExtensionKind)}><optgroup label={c('common')}>{EXTENSION_COMMON_KINDS.map(kind=><option key={kind} value={kind}>{c(kind)}</option>)}</optgroup><optgroup label={c('other')}>{EXTENSION_KINDS.filter(kind=>!EXTENSION_COMMON_KINDS.includes(kind)).map(kind=><option key={kind} value={kind}>{c(kind)}</option>)}</optgroup></select></label>
  {!draft.ready||!value?<p role={draft.error?'alert':'status'}>{draft.error?c('error'):t('Проверяем локальное хранилище…')}</p>:<>
   <p className={styles.muted}>{c('local')}</p><p className={styles.warning}>{c('draft')}</p>
   {closed&&<p role="alert">{t('Верните случай в работу перед добавлением материалов.')}</p>}{draft.error&&<p role="alert">{c('error')}</p>}{notice&&<p role="status">{notice}</p>}
   <div className={styles.quickActions} aria-label={c('document')}>
    {caseId?<button className={styles.primary} type="button" disabled={disabled||!hasDocument||!destination} onClick={()=>void save(false,true)}>{c('saveReturn')}</button>:destinationPicker}
    <button type="button" disabled={disabled||!hasSource} onClick={()=>void generate()}>{c(hasDocument?'newVersion':'generate')}</button>
    {!caseId&&destination&&<button className={styles.primary} type="button" disabled={disabled||!hasDocument} onClick={()=>void save(false,true)}>{c('saveReturn')}</button>}
    {busy&&<button type="button" onClick={cancel}>{c('cancel')}</button>}
   </div>
   <div className={styles.layout}>
    <section className={styles.panel}>
     <h2>{c('notes')}</h2><label>{c('notes')}<textarea rows={7} maxLength={100000} disabled={disabled} value={value.notes} onChange={event=>change({notes:event.target.value})}/></label>
     {current&&<button type="button" disabled={disabled} onClick={()=>change({notes:[value.notes,protocolSource(current)].filter(Boolean).join('\n\n')})}>{c('context')}</button>}
     <details open={mode==='scribe'||undefined}><summary>{c('scribe')}</summary><ProtocolExtensionAudio key={'audio:'+value.document.id} draftKey={'protocol-audio:v1:'+value.document.id} locale={locale} disabled={busy||saving||closed} onBusy={setAudioBusy} onText={text=>{draft.setValue(old=>old&&({...old,transcript:[old.transcript,text].filter(Boolean).join('\n\n')}));setNotice('');}}/><label>{c('transcript')}<textarea rows={6} maxLength={100000} disabled={disabled} value={value.transcript} onChange={event=>change({transcript:event.target.value})}/></label></details>
    </section>
    <section className={styles.panel}><h2>{c('document')}</h2><ProtocolLayoutEditor key={mode+':'+locale} document={value.document} disabled={disabled} onChange={document=>change({document})}/>{stale&&<p className={styles.warning} role="status">{c('stale')}</p>}
     {value.document.sections.map((section,index)=><details key={section.id} className={styles.section} open={index===0||Boolean(section.text.trim())}><summary>{section.title}{!section.text.trim()&&<small className={styles.muted}> · {c('missing')}</small>}</summary><label>{section.title}<textarea rows={3} placeholder={c('missing')} disabled={disabled} value={section.text} onChange={event=>editSection(index,event.target.value)}/></label>{Boolean(section.sourceIds?.length)&&<small className={styles.muted}>{section.sourceIds!.map(id=>'['+id+']').join(' ')}</small>}</details>)}
     {Boolean(value.previousVersions?.length)&&<details><summary>{c('versions')} · {value.previousVersions!.length}</summary>{value.previousVersions!.map((version,index)=><div key={index}><span>{index+1} · {new Date(version.savedAt).toLocaleString(locale)}</span><pre>{protocolText(version.document)}</pre><button type="button" disabled={disabled} onClick={()=>{draft.setValue(restoreExtensionVersion(value,index));setNotice('');}}>{c('restoreVersion')}</button></div>)}</details>}
     {value.document.sourceSnapshot&&<details><summary>{c('sources')}</summary><pre>{value.document.sourceSnapshot}</pre></details>}
     {value.usage&&<p className={styles.muted}>{value.usage.model} · {value.usage.billedUsd!==undefined?'OpenRouter':'≈'} ${Number(value.usage.billedUsd??value.usage.estimatedUsd).toFixed(6)} · {(value.usage.durationMs/1000).toFixed(1)} s</p>}
    </section>
   </div>
   <details className={styles.export}><summary>{c('moreActions')}</summary><div className={styles.actions}><button type="button" disabled={!hasDocument} onClick={download}>{c('download')}</button><button type="button" disabled={!hasDocument} onClick={()=>void downloadDocx(exportTitle,exportText(value.document),locale).catch(()=>setNotice(c('error')))}>DOCX</button><button type="button" disabled={!hasDocument} onClick={()=>setPrint(true)}>{c('print')}</button></div>{caseId&&destinationPicker}<div className={styles.actions}><button type="button" disabled={disabled||!hasDocument||!destination} onClick={()=>void save()}>{c('save')}</button><button type="button" disabled={disabled||!hasDocument} onClick={()=>void save(true,true)}>{c('createCase')}</button></div></details>
   {print&&<NativeProtocolPrint title={exportTitle} locale={locale} text={exportText(value.document)} onClose={()=>setPrint(false)}/>}</>}
 </main>;
}
