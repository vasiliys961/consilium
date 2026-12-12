'use client';
import {useEffect,useRef,useState} from 'react';
import {readVaultDraftVersioned,writeVaultDraftVersioned,registerVaultFlush} from '@/lib/local-vault';
import {mergeExtensionVersions,readExtensionVersions} from '@/lib/protocol-extension-versions';
import {upgradeEmptyNoteTemplate} from '@/packages/protocol-extension/note-templates';
import type {ExtensionState} from '@/packages/protocol-extension/catalog';
/** Compare-and-swap persists separate mode/language/case drafts and refuses to overwrite another tab. */
export function useProtocolExtensionDraft(key:string,initial:()=>Promise<ExtensionState>){
 const [value,setValue]=useState<ExtensionState|null>(null),[ready,setReady]=useState(''),[error,setError]=useState(false);
 const latest=useRef<{key:string;value:ExtensionState}>(),revision=useRef(new Map<string,string|undefined>()),saved=useRef(new Map<string,string>()),queue=useRef(Promise.resolve());
 if(ready===key&&value)latest.current={key,value};
 const flush=()=>{const snapshot=latest.current;if(!snapshot)return queue.current;const signature=JSON.stringify(snapshot.value);
  const write=queue.current.catch(()=>{}).then(async()=>{if(saved.current.get(snapshot.key)===signature)return;const next=await writeVaultDraftVersioned(snapshot.key,snapshot.value,revision.current.get(snapshot.key));revision.current.set(snapshot.key,next);saved.current.set(snapshot.key,signature);setError(false);});queue.current=write;return write;
 };
 const flushRef=useRef(flush);flushRef.current=flush;
 useEffect(()=>registerVaultFlush(()=>flushRef.current()),[]);
 useEffect(()=>{let active=true;setReady('');setError(false);void flushRef.current().then(async()=>{const stored=await readVaultDraftVersioned<ExtensionState>(key);const base=upgradeEmptyNoteTemplate(stored.value??await initial());const shared=await readExtensionVersions(base.document.id);const next={...base,previousVersions:mergeExtensionVersions(base.document.id,shared,base.previousVersions??[])};if(!active)return;if(next.version!==1)throw Error('draft_version');const storedRevision=stored.value?stored.revision:await writeVaultDraftVersioned(key,next,stored.revision);if(!active)return;revision.current.set(key,storedRevision);saved.current.set(key,JSON.stringify(stored.value??next));latest.current={key,value:next};setValue(next);setReady(key);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[key]);
 useEffect(()=>{if(ready!==key||!value)return;const timer=setTimeout(()=>void flushRef.current().catch(()=>setError(true)),250);return()=>clearTimeout(timer);},[key,value,ready]);
 useEffect(()=>{const guard=(event:BeforeUnloadEvent)=>{const pending=latest.current;if(pending&&saved.current.get(pending.key)!==JSON.stringify(pending.value)){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',guard);return()=>{window.removeEventListener('beforeunload',guard);void flushRef.current().catch(()=>{});};},[]);
 return {value,ready:ready===key,error,setValue,flush};
}
