"use client";
import {useEffect,useState} from 'react';
import LinkCollection from '../link-collection/page';
import Discussion from './discussion';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
export default function GuidelinesEntry(){
 const {t}=useWorkspaceLanguage();const [discuss,setDiscuss]=useState(false);useEffect(()=>{const p=new URLSearchParams(location.search);if(p.has('report')||p.get('discuss')==='1')setDiscuss(true);},[]);
 return <><nav style={{padding:20,display:'flex',gap:16}}><button type="button" aria-pressed={!discuss} onClick={()=>setDiscuss(false)}>{t('Найти документ и ссылку')}</button><button type="button" aria-pressed={discuss} onClick={()=>setDiscuss(true)}>{t('Обсудить содержание')}</button></nav>{discuss?<Discussion/>:<LinkCollection/>}</>;
}
