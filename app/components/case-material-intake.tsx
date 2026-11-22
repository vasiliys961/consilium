'use client';
import {useRef} from 'react';
import {DocumentScanner} from './document-scanner';
import {PhoneImport} from './phone-import';
import {useWorkspaceLanguage} from './workspace-language';
export function CaseMaterialIntake({caseId,disabled,onFiles}:{caseId:string;disabled:boolean;onFiles:(files:FileList)=>Promise<boolean>}){
 const {t,language}=useWorkspaceLanguage();const picker=useRef<HTMLInputElement>(null);
 async function receive(file:File){const transfer=new DataTransfer();transfer.items.add(file);if(!await onFiles(transfer.files))throw Error(t('Материал не добавлен. Проверьте сообщение в случае.'));}
 return <section aria-label={t('Добавить материалы в случай')}>
  <div role="group" aria-label={t('Способы добавления материалов')}>
   <input ref={picker} type="file" hidden multiple onChange={event=>{if(event.target.files)void onFiles(event.target.files);event.target.value='';}}/>
   <button type="button" disabled={disabled} onClick={()=>picker.current?.click()}>{t('Добавить файлы с компьютера')}</button>
   <PhoneImport sessionId={caseId} buttonLabel="Со смартфона · QR" disabled={disabled} locale={language} onFile={receive}/>
   <details><summary>{t('Открыть сканер · добавить PDF в случай')}</summary><DocumentScanner disabled={disabled} pdfActionLabel="Добавить PDF в материалы случая" onPdf={receive}/></details>
  </div>
  <p>{t('Файлы с телефона и PDF сканера поступают прямо в материалы этого случая. Скачивать и загружать их повторно не нужно.')}</p>
 </section>;
}
