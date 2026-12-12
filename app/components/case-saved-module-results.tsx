"use client";
import Link from 'next/link';
import type {ClinicalCase,Event} from '@/lib/casebook';
import {savedModuleHistory,savedModuleTitle} from '@/lib/case-result-display';
import {moduleHref} from '@/lib/material-routing';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseSavedModuleResults({record,focusRecent,formatDate}:{record:Pick<ClinicalCase,'id'|'events'>;focusRecent:boolean;formatDate:(value:string)=>string}){
 const {t}=useWorkspaceLanguage();const {recent,earlier}=savedModuleHistory(record.events);
 const entry=(event:Event,open=false)=><details key={event.id} open={open}><summary>{t(savedModuleTitle(event))} · {formatDate(event.at)}</summary><p style={{whiteSpace:'pre-wrap'}}>{event.text}</p>{event.moduleResult&&<details><summary>{t('Материалы случая')}</summary>{event.moduleResult.sources.map(source=><p key={source.key}><Link href={moduleHref(event.moduleResult!.module,record.id)+'&material='+encodeURIComponent(source.key)+'&result='+encodeURIComponent(event.id)}>{source.name}</Link></p>)}</details>}</details>;
 return <section id="saved-results" tabIndex={-1} aria-label={t('Сохранённые результаты модулей')}>{recent.map(event=>entry(event,focusRecent))}{earlier.length>0&&<details><summary>{t('Ранее сохранённые результаты')} · {earlier.length}</summary>{earlier.map(event=>entry(event))}</details>}</section>;
}
