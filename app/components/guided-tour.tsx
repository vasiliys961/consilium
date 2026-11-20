'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {TOUR_KEY,TOUR_EVENT,TOUR_PATHS,parseTourState,storeTour,tourHref,type GuidedTourState} from '@/lib/guided-tour';
import {guidedTourCopy} from '@/lib/guided-tour-copy';
import {flushVault} from '@/lib/local-vault';
import {useWorkspaceLanguage} from './workspace-language';

/** A local guide across existing pages. Never clicks clinical actions or requests permission to record. */
export function GuidedTour(){
 const router=useRouter(),{language}=useWorkspaceLanguage();
 const [tour,setTour]=useState<GuidedTourState|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const copy=guidedTourCopy(language);
 useEffect(()=>{const read=()=>{try{setTour(parseTourState(sessionStorage.getItem(TOUR_KEY)));}catch{setTour(null);}};read();window.addEventListener(TOUR_EVENT,read);return()=>window.removeEventListener(TOUR_EVENT,read);},[]);
 if(!tour)return null;
 async function move(step:number){if(!tour||busy)return;setBusy(true);setError(false);try{await flushVault();const next={...tour,step};storeTour(next);router.push(tourHref(step,tour.caseId));}catch{setError(true);}finally{setBusy(false);}}
 return <aside role="region" aria-label={copy.title} dir={language==='ar'?'rtl':'ltr'} style={{position:'fixed',insetInlineEnd:20,bottom:20,zIndex:1500,width:'min(390px,calc(100vw - 32px))',maxHeight:'65vh',overflowY:'auto',padding:20,border:'2px solid #638a70',borderRadius:14,background:'#f7faf6',color:'#23372a',boxShadow:'0 8px 35px #172b2228'}}>
  <header style={{display:'flex',justifyContent:'space-between',gap:12}}><strong>{copy.title} · {tour.step+1}/{TOUR_PATHS.length}</strong><button type="button" disabled={busy} aria-label={copy.close} onClick={()=>storeTour(null)}>×</button></header>
  <div aria-live="polite"><h2 style={{fontSize:21,marginBlock:'14px 8px'}}>{copy.titles[tour.step]}</h2><p style={{lineHeight:1.65,marginBlock:'8px 16px'}}>{copy.text[tour.step]}</p></div>
  {error&&<p role="alert">{copy.error}</p>}
  <nav style={{display:'flex',justifyContent:'space-between',gap:12}}><button type="button" disabled={busy||tour.step===0} onClick={()=>void move(tour.step-1)}>{copy.back}</button>{tour.step===TOUR_PATHS.length-1?<button type="button" disabled={busy} onClick={()=>storeTour(null)}>{copy.done}</button>:<button type="button" disabled={busy} onClick={()=>void move(tour.step+1)}>{copy.next} →</button>}</nav>
 </aside>;
}
