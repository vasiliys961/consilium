'use client';
import {useEffect,useRef,useState} from 'react';
import {readVaultDraftVersioned,writeVaultDraftVersioned,registerVaultFlush} from '@/lib/local-vault';
import {referenceChoices,type ReferenceChoice} from '@/lib/reference-selection';
export function useReferenceSelection(caseId:string,enabled:boolean){
 const key='reference-selection:v1:'+JSON.stringify([caseId||'standalone']),[state,setState]=useState<{key:string;items:ReferenceChoice[]}>(),[error,setError]=useState(false);
 const latest=useRef<typeof state>(),saved=useRef(new Map<string,string>()),revisions=useRef(new Map<string,string|undefined>()),queue=useRef(Promise.resolve());latest.current=state;
 function flush(){const snapshot=latest.current;if(!snapshot)return queue.current;const signature=JSON.stringify(snapshot.items);const write=queue.current.catch(()=>{}).then(async()=>{if(saved.current.get(snapshot.key)===signature)return;const revision=await writeVaultDraftVersioned(snapshot.key,{version:1,items:snapshot.items},revisions.current.get(snapshot.key));revisions.current.set(snapshot.key,revision);saved.current.set(snapshot.key,signature);setError(false);});queue.current=write;return write;}
 const writer=useRef(flush);writer.current=flush;
 useEffect(()=>registerVaultFlush(()=>writer.current()),[]);
 useEffect(()=>{if(!enabled)return;let active=true;setError(false);void writer.current().then(async()=>{const stored=await readVaultDraftVersioned<{version:number;items:unknown}>(key);if(stored.value&&stored.value.version!==1)throw Error('selection_version');const items=referenceChoices(stored.value?.items??[]);if(!active)return;revisions.current.set(key,stored.revision);saved.current.set(key,JSON.stringify(items));setState({key,items});}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[key,enabled]);
 useEffect(()=>{if(!enabled||state?.key!==key)return;const timer=setTimeout(()=>void writer.current().catch(()=>setError(true)),250);return()=>clearTimeout(timer);},[state,key,enabled]);
 useEffect(()=>{const guard=(event:BeforeUnloadEvent)=>{const snapshot=latest.current;if(snapshot&&saved.current.get(snapshot.key)!==JSON.stringify(snapshot.items)){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',guard);return()=>{window.removeEventListener('beforeunload',guard);void writer.current().catch(()=>{});};},[]);
 function set(items:ReferenceChoice[]){const next={key,items:referenceChoices(items)};latest.current=next;setState(next);setError(false);}
 async function clear(){set([]);await writer.current();}
 return {items:state?.key===key?state.items:[],ready:enabled&&state?.key===key,error,set,clear,flush};
}
