'use client';
import {useEffect,useRef,useState} from 'react';
import {readVaultDraftVersioned,writeVaultDraftVersioned,registerVaultFlush} from '@/lib/local-vault';
import {assertNoteNotDeleted,noteDraftGuard} from '@/lib/protocol-note-documents';
import {mergeExtensionVersions,readExtensionVersions} from '@/lib/protocol-extension-versions';
import {openReadyNoteInput} from '@/packages/protocol-extension/ready-note-templates';
import {upgradeEmptyNoteTemplate} from '@/packages/protocol-extension/note-templates';
import type {ExtensionState} from '@/packages/protocol-extension/catalog';
/** Compare-and-swap persists separate mode/language/case drafts and refuses to overwrite another tab. */
export function useProtocolExtensionDraft(key:string,initial:()=>Promise<ExtensionState>){
 const [value,setValue]=useState<ExtensionState|null>(null),[ready,setReady]=useState(''),[error,setError]=useState('');
 const latest=useRef<{key:string;value:ExtensionState}>(),revision=useRef(new Map<string,string|undefined>()),saved=useRef(new Map<string,string>()),queue=useRef(Promise.resolve());
 const deleted=useRef(new Set<string>());
 if(ready===key&&value&&!deleted.current.has(value.document.id))latest.current={key,value};
 function fail(error:unknown){const code=error instanceof Error?error.message:'draft_error';setError(code);if(code==='note_deleted'){if(latest.current)deleted.current.add(latest.current.value.document.id);latest.current=undefined;setValue(null);setReady('');}}
 function discard(){if(latest.current)deleted.current.add(latest.current.value.document.id);latest.current=undefined;setValue(null);setReady('');}
 const flush=()=>{const snapshot=latest.current;if(!snapshot)return queue.current.catch(()=>{});const signature=JSON.stringify(snapshot.value);
  const write=queue.current.catch(()=>{}).then(async()=>{if(saved.current.get(snapshot.key)===signature)return;const next=await writeVaultDraftVersioned(snapshot.key,snapshot.value,revision.current.get(snapshot.key),await noteDraftGuard(snapshot.value));revision.current.set(snapshot.key,next);saved.current.set(snapshot.key,signature);setError('');});queue.current=write;return write;
 };
 const flushRef=useRef(flush);flushRef.current=flush;
 useEffect(()=>registerVaultFlush(()=>flushRef.current()),[]);
 useEffect(()=>{let active=true;const check=()=>{const current=latest.current;if(current)void assertNoteNotDeleted(current.value.document.id,current.value.noteEpoch).catch(error=>{if(active&&latest.current?.value.document.id===current.value.document.id)fail(error);});};const removed=(event:Event)=>{if((event as CustomEvent<string>).detail===latest.current?.value.document.id)fail(Error('note_deleted'));};const channel=typeof BroadcastChannel==='undefined'?undefined:new BroadcastChannel('protocol-notes-lifecycle');if(channel)channel.onmessage=event=>{if(event.data?.deleted===latest.current?.value.document.id)fail(Error('note_deleted'));};window.addEventListener('focus',check);window.addEventListener('protocol-note-deleted',removed);return()=>{active=false;channel?.close();window.removeEventListener('focus',check);window.removeEventListener('protocol-note-deleted',removed);};},[]);
 useEffect(()=>{let active=true;setReady('');setError('');void flushRef.current().then(async()=>{const stored=await readVaultDraftVersioned<ExtensionState>(key);const base=openReadyNoteInput(upgradeEmptyNoteTemplate(stored.value??await initial()));await assertNoteNotDeleted(base.document.id,base.noteEpoch);const shared=await readExtensionVersions(base.document.id);const next={...base,previousVersions:mergeExtensionVersions(base.document.id,shared,base.previousVersions??[])};if(!active)return;if(next.version!==1)throw Error('draft_version');const storedRevision=stored.value?stored.revision:await writeVaultDraftVersioned(key,next,stored.revision,await noteDraftGuard(next));if(!active)return;revision.current.set(key,storedRevision);saved.current.set(key,JSON.stringify(stored.value??next));deleted.current.delete(next.document.id);latest.current={key,value:next};setValue(next);setReady(key);}).catch(error=>{if(active)fail(error);});return()=>{active=false;};},[key]);
 useEffect(()=>{if(ready!==key||!value)return;const timer=setTimeout(()=>void flushRef.current().catch(fail),250);return()=>clearTimeout(timer);},[key,value,ready]);
 useEffect(()=>{const guard=(event:BeforeUnloadEvent)=>{const pending=latest.current;if(pending&&saved.current.get(pending.key)!==JSON.stringify(pending.value)){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',guard);return()=>{window.removeEventListener('beforeunload',guard);void flushRef.current().catch(()=>{});};},[]);
 return {value,ready:ready===key,error,setValue,flush,discard};
}
