"use client";
import Link from 'next/link';
import {liveCopy} from '@/lib/live-camera/copy';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {PhysicianTaskAssistant} from '@/app/components/physician-task-assistant';
import {approvedTaskVideos,stationHelpTasks,stationHelpSections} from '@/lib/station-help';
import {stationProtocolHref} from '@/lib/station-entry';
export default function HelpPage(){const {t,language}=useWorkspaceLanguage();return <main style={{maxWidth:1000,margin:'auto',padding:24}}>
 <Link href="/">← {t('Главная')}</Link><LanguageSwitcher/><h1>{t('Инструкция для врача')}</h1>{process.env.NEXT_PUBLIC_CONSILIUM_LC1A==='1'&&<p><Link href='/live-camera/help'>{liveCopy(language)('title')}</Link></p>}
 <div style={{display:'grid',gap:16,gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))'}}>{stationHelpTasks.map(task=><section key={task.id} style={{border:'1px solid #c5d6ca',padding:20,borderRadius:10}}><h2>{t(task.title)}</h2><p>{task.en}{language!=='en'&&<><br/>{t(task.ru)}</>}</p><Link href={task.id==='protocol'?stationProtocolHref(language):task.href}>{t(task.title)} →</Link>{approvedTaskVideos.filter(v=>v.task===task.id).map(video=><video key={video.src} controls preload="none" src={video.src} aria-label={video.title}/>)}</section>)}</div>
 <div style={{marginTop:24}}>{stationHelpSections.map(item=><section key={item.title}><h2>{t(item.title)}</h2><p>{item.en}{language!=='en'&&<><br/>{t(item.ru)}</>}</p></section>)}</div>
 <details style={{marginTop:24}}><summary>Copilot · {t('Инструкция для врача')}</summary><PhysicianTaskAssistant/></details>
 </main>;}
