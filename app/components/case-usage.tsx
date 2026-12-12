'use client';
import {caseUsageSummary} from '@/lib/case-dialogue-ui';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import type {ClinicalCase} from '@/lib/casebook';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseUsage({value}:{value:ClinicalCase}){
 const {language,t}=useWorkspaceLanguage(),usage=caseUsageSummary(value),c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
 return <details style={{marginTop:24}}><summary>{c('costs')}</summary><p>{c('actual')}: ${usage.billed.toFixed(6)}{usage.estimated>0&&<> · {c('estimate')}: ≈${usage.estimated.toFixed(6)}</>}</p>{usage.unknown>0&&<p>{c('unknown')}</p>}{usage.speech.length>0&&<details><summary>{t('Голосовой ввод')} · {usage.speech.length}</summary>{usage.speech.map(row=><p key={row.id}>{new Date(row.at).toLocaleString(language)} · {row.model} · {row.costUsd===null?c('unknown'):'$'+row.costUsd.toFixed(6)}</p>)}</details>}</details>;
}
