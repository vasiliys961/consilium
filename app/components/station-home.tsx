"use client";
import {extensionCopy} from '@/packages/protocol-extension/copy';
import Link from 'next/link';
import {LanguageSwitcher} from './language-switcher';
import {useWorkspaceLanguage} from './workspace-language';
import {stationProtocolHref,STATION_TOOLS} from '@/lib/station-entry';
export default function StationHome(){
 const {t,language}=useWorkspaceLanguage();
 return <main style={{maxWidth:1080,margin:'0 auto',padding:'18px 20px'}}>
  <header style={{display:'flex',gap:20,justifyContent:'space-between',flexWrap:'wrap'}}><strong>Consilium · Doctor Opus</strong><LanguageSwitcher/></header>
  <h1>{t('Рабочее место врача')}</h1>
  <nav aria-label={t('Рабочее место врача')} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:12,marginBlock:20}}>
   {[['Спросить специалиста','/consult'],['Протокол осмотра',stationProtocolHref(language)],['Клинические случаи','/workspace']].map(([label,href])=>label==='Протокол осмотра'?<div key={href} style={{padding:18,border:'1px solid #9cb6a6',borderRadius:12,background:'#f4f8f3'}}><Link href={href} style={{display:'block',fontSize:22,color:'#18462d'}}>{t(label)}</Link><Link href={'/protocol/extended?locale='+language} style={{display:'inline-block',marginTop:8,color:'#245f42'}}>{extensionCopy(language,'formats')} →</Link></div>:<Link key={href} href={href} style={{padding:20,border:'1px solid #9cb6a6',borderRadius:12,fontSize:22,background:'#f4f8f3',color:'#18462d'}}>{t(label)}</Link>)}
  </nav>
  <h2>{t('Модули анализа')}</h2>
  <nav style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12}}>{STATION_TOOLS.map(([label,href])=><Link key={href} href={href} style={{padding:16,border:'1px solid #c5d6ca',borderRadius:8}}>{t(label)}</Link>)}</nav>
  <p style={{marginTop:30}}><Link href="/help">{t('Инструкция для врача')} · Copilot</Link></p>
 </main>;
}
