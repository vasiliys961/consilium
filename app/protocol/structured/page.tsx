'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {readCases} from '@/lib/casebook';
import {protocolText,type ProtocolDocument} from '@/packages/protocol/document';
import {downloadDocx} from '@/lib/download-docx';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {noteCopy} from '@/packages/protocol-extension/note-copy';
/** Compatibility URL: old saved documents remain readable; the former case-bound editor is no longer a workflow. */
export default function ArchivedProtocol(){
 const {language,t}=useWorkspaceLanguage(),[document,setDocument]=useState<ProtocolDocument>(),[error,setError]=useState(false);
 useEffect(()=>{const params=new URLSearchParams(location.search),id=params.get('document'),owner=params.get('case');if(!id||!owner){location.replace('/protocol/extended?'+new URLSearchParams({locale:params.get('locale')??language}));return;}let active=true;void readCases(true).then(rows=>{const note=rows.find(row=>row.id===owner)?.protocols?.find(note=>note.id===id);if(active){if(note)setDocument(note);else setError(true);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[]);
 return <main className="module-page"><h1>{noteCopy(document?.locale??language,'archive')}</h1><Link href={'/protocol/extended?locale='+(document?.locale??language)}>{noteCopy(document?.locale??language,'title')}</Link>{error?<p role="alert">{t('Выбранный документ не найден в этом случае и языке.')}</p>:document?<><pre style={{whiteSpace:'pre-wrap'}}>{protocolText(document)}</pre><button onClick={()=>void downloadDocx(noteCopy(document.locale,'archive'),protocolText(document),document.locale)}>{t('Скачать документ')}</button></>:<p>{t('Проверяем локальное хранилище…')}</p>}</main>;
}
