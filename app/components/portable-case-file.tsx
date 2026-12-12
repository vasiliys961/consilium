'use client';
import {LocalizedFileInput} from '@/app/components/localized-file-input';
import {useEffect,useRef,useState} from 'react';
import {useWorkspaceLanguage} from './workspace-language';
import {createPortableCaseFile,restorePortableCaseFile,portableCaseFileNeedsPassword,PortableCaseCollisionError,PORTABLE_CASE_EXTENSION} from '@/lib/portable-case-file';
const MAX_ARCHIVE_SIZE=110*1024*1024;
export function PortableCaseExport({caseId,beforeExport}:{caseId:string;beforeExport:()=>Promise<boolean>}){
 const {t}=useWorkspaceLanguage();
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [prepared,setPrepared]=useState<{url:string;filename:string}|null>(null);
 const urlRef=useRef<string|null>(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
 async function exportOne(){
  setBusy(true);setStatus('');
  try{
   if(!(await beforeExport()))throw Error('Не удалось сохранить последние изменения случая. Архив не создан.');
   const text=await createPortableCaseFile(caseId);
   if(!mounted.current)return;
   if(urlRef.current)URL.revokeObjectURL(urlRef.current);
   const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
   const filename=`case-${caseId.slice(0,8)}${PORTABLE_CASE_EXTENSION}`;
   urlRef.current=url;setPrepared({url,filename});
   const a=document.createElement('a');a.href=url;a.download=filename;a.click();
   setStatus('Файл случая готов. Пароль не требуется.');
  }catch(error){setStatus(error instanceof Error?error.message:'Не удалось создать файл случая.');}
  finally{setBusy(false);}
 }
 return <details><summary>{t('Сохранить случай на компьютер')}</summary>
  <p>{t('Файл содержит материалы, историю и данные пациента. Он сохраняется без пароля; защиту файла на своём компьютере выбирает врач.')}</p>
  <button type="button" disabled={busy} onClick={()=>void exportOne()}>{t(busy?'Готовим файл случая…':'Скачать полный случай без пароля')}</button>
  {status&&<p role="status">{t(status)}</p>}
  {prepared&&<p><a href={prepared.url} download={prepared.filename}>{t('Скачать подготовленный файл случая')}</a></p>}
 </details>;
}
export function PortableCaseImport({onImported}:{onImported:(id:string)=>Promise<void>}){
 const {t}=useWorkspaceLanguage();
 const [file,setFile]=useState<File|null>(null),[password,setPassword]=useState(''),[encrypted,setEncrypted]=useState(false);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const selection=useRef(0);
 async function choose(next:File|null){
  const version=++selection.current;setFile(null);setPassword('');setEncrypted(false);setStatus('');
  if(!next)return;
  if(next.size>MAX_ARCHIVE_SIZE){setStatus('Файл слишком большой. Максимум 110 МБ.');return;}
  try{const protection=portableCaseFileNeedsPassword(await next.text());if(version===selection.current){setEncrypted(protection);setFile(next);}}
  catch(error){if(version===selection.current)setStatus(error instanceof Error?error.message:'Не удалось открыть файл случая.');}
 }
 async function importOne(){
  if(!file||encrypted&&!password)return;
  setBusy(true);setStatus('');
  try{
   const text=await file.text();let result;
   try{result=await restorePortableCaseFile(text,password);}
   catch(error){
    if(!(error instanceof PortableCaseCollisionError))throw error;
    if(!window.confirm(t('Случай с таким кодом уже сохранён. Создать отдельную копию? Существующий случай не изменится.'))){setStatus('Восстановление отменено, сохранённый случай не изменён.');return;}
    result=await restorePortableCaseFile(text,password,'copy');
   }
   setPassword('');setFile(null);setEncrypted(false);await onImported(result.id);
   setStatus(result.copied?'Создана отдельная копия без замены существующего случая.':'Случай восстановлен вместе с материалами и историей. Откройте его в списке.');
  }catch(error){setStatus(error instanceof Error?error.message:'Не удалось открыть файл случая.');}
  finally{setBusy(false);}
 }
 return <details><summary>{t('Восстановить случай из файла')}</summary>
  <p>{t('Выберите файл .doctor-opus-case. Пароль нужен только для старых зашифрованных файлов.')}</p>
  <label>{t('Файл случая')}<LocalizedFileInput type="file" accept={PORTABLE_CASE_EXTENSION} disabled={busy} onChange={event=>void choose(event.target.files?.[0]??null)}/></label>
  {encrypted&&<label>{t('Пароль старого зашифрованного файла')}<input type="password" autoComplete="current-password" disabled={busy} value={password} onChange={event=>setPassword(event.target.value)}/></label>}
  <p><button type="button" disabled={busy||!file||encrypted&&!password} onClick={()=>void importOne()}>{t(busy?'Проверяем и восстанавливаем…':'Восстановить случай')}</button></p>
  {status&&<p role="status">{t(status)}</p>}
 </details>;
}
