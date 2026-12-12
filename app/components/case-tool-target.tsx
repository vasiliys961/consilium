'use client';
import {useCaseSessionGuard} from './case-session-guard';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {readCases,openNewCase,caseTitle,type ClinicalCase} from '@/lib/casebook';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseToolTarget({value,onChange,disabled=false}:{value:string;onChange:(id:string)=>void;disabled?:boolean}){
 useCaseSessionGuard(value);
 const {t}=useWorkspaceLanguage();const [cases,setCases]=useState<ClinicalCase[]>([]),[error,setError]=useState(false),[creating,setCreating]=useState(false);
 useEffect(()=>{let active=true;void readCases(true).then(all=>{if(!active)return;const available=all.filter(c=>c.status==='active'&&!c.deletedAt);setCases(available);const id=new URLSearchParams(window.location.search).get('case');if(id&&available.some(c=>c.id===id))onChange(id);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[onChange]);
 return <section style={{border:'1px solid #bbd0c1',padding:14,borderRadius:8,marginBlock:18}}><label>{t('Сохранить результат в случай')}<select disabled={disabled||creating} value={value} onChange={e=>onChange(e.target.value)}><option value="">{t('Выберите активный случай')}</option>{cases.map(c=><option key={c.id} value={c.id}>{caseTitle(c,t('Клинический случай'))}</option>)}</select></label><button type="button" disabled={disabled||creating} onClick={()=>{if(creating)return;setCreating(true);void readCases(true).then(saved=>openNewCase(saved)).then(created=>{setCases(previous=>[...previous,created]);onChange(created.id);setError(false);}).catch(()=>setError(true)).finally(()=>setCreating(false));}}>{t('Новый случай для результата')}</button>{value&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('returnCase')===value&&<p>{t('Сохранение вернёт результат в выбранный случай.')}</p>}{value&&<Link href={'/workspace?case='+encodeURIComponent(value)}>{t('Открыть выбранный случай')}</Link>}{error&&<p role="status">{t('Не удалось открыть случаи. Проверьте хранилище.')}</p>}</section>;
}
