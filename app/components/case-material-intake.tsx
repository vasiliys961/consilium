'use client';
import {caseBatchText} from '@/lib/case-batch-copy';
import {CameraImport} from './camera-import';
import {useRef} from 'react';
import {DocumentScanner} from './document-scanner';
import {PhoneImport} from './phone-import';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseFilePicker({disabled,onFiles,label='Добавить файлы с компьютера',directory=false,zip=false}:{disabled:boolean;onFiles:(files:FileList)=>Promise<boolean>;label?:string;directory?:boolean;zip?:boolean}){
 const {t,language}=useWorkspaceLanguage();
 const picker=useRef<HTMLInputElement>(null);
 return <>
  <input ref={picker} type="file" hidden multiple disabled={disabled} accept={zip?'.zip':undefined} {...(directory?{webkitdirectory:'',directory:''}:{})} onChange={event=>{if(event.target.files?.length)void onFiles(event.target.files);event.target.value='';}}/>
  <button type="button" disabled={disabled} onClick={()=>picker.current?.click()}>{directory?caseBatchText(language,'folder'):zip?caseBatchText(language,'zip'):t(label)}</button>
 </>;
}
export function CaseMaterialIntake({caseId,disabled,onFiles}:{caseId:string;disabled:boolean;onFiles:(files:FileList)=>Promise<boolean>}){
 const {t,language}=useWorkspaceLanguage();
 async function receive(file:File){const transfer=new DataTransfer();transfer.items.add(file);if(!await onFiles(transfer.files))throw Error(t('Материал не добавлен. Проверьте сообщение в случае.'));}
 return <section aria-label={t('Добавить материалы в случай')}>
  <div role="group" aria-label={t('Способы добавления материалов')}>
   <CameraImport caseId={caseId} disabled={disabled} locale={language} onFile={receive}/>
   <CaseFilePicker disabled={disabled} onFiles={onFiles}/>
   <CaseFilePicker disabled={disabled} onFiles={onFiles} directory label="Добавить папку"/>
   <CaseFilePicker disabled={disabled} onFiles={onFiles} zip label="Добавить ZIP"/>
   <PhoneImport sessionId={caseId} buttonLabel="Со смартфона · QR" disabled={disabled} locale={language} onFile={receive}/>
   <details><summary>{t('Открыть сканер · добавить PDF в случай')}</summary><DocumentScanner disabled={disabled} pdfActionLabel="Добавить PDF в материалы случая" onPdf={receive}/></details>
  </div>
  <p>{t('Файлы с телефона и PDF сканера поступают прямо в материалы этого случая. Скачивать и загружать их повторно не нужно.')}</p>
 </section>;
}
