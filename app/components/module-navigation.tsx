'use client';
import Link from 'next/link';
import {liveCopy,liveEnabled} from '@/lib/live-camera/copy';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import {flushVault} from '@/lib/local-vault';
import {useWorkspaceLanguage} from './workspace-language';
/** Return identity is the originating case, independent of a tool's current save destination. */
export function ModuleNavigation(){
 const pathname=usePathname(),{t,language}=useWorkspaceLanguage();const [origin,setOrigin]=useState(''),[error,setError]=useState('');
 useEffect(()=>{const read=()=>{const p=new URLSearchParams(location.search);setOrigin(p.get('returnCase')||p.get('case')||'');};read();window.addEventListener('popstate',read);return()=>window.removeEventListener('popstate',read);},[pathname]);
 if(pathname==='/'||pathname==='/workspace'||pathname.startsWith('/phone/')||pathname==='/clean')return null;
 async function leave(href:string){try{await flushVault();window.location.assign(href);}catch{setError(t('Не удалось сохранить черновик. Останьтесь на странице и сохраните материалы.'));}}
 return <nav aria-label={t('Навигация инструмента')} style={{display:'flex',gap:18,flexWrap:'wrap',padding:'10px 20px'}}><Link href="/" onClick={e=>{e.preventDefault();void leave('/');}}>{t('На главную')}</Link>{origin&&!pathname.startsWith('/protocol')&&<Link href={'/workspace?case='+encodeURIComponent(origin)} onClick={e=>{e.preventDefault();void leave('/workspace?case='+encodeURIComponent(origin));}}>{t('Вернуться в случай')}</Link>}{liveEnabled()&&!pathname.startsWith('/live-camera')&&<Link href='/live-camera' target='_blank' rel='noreferrer'>{liveCopy(language)('title')}</Link>}{error&&<p role="alert">{error}</p>}</nav>;
}
