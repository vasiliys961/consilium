'use client';
import {LocalizedFileInput} from '@/app/components/localized-file-input';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import Link from 'next/link';
import {readCases,caseTitle,type ClinicalCase} from '@/lib/casebook';
import {attachInboxFileToCase,createCaseFromInboxFile} from '@/lib/inbox-case-transfer';
import {useEffect,useRef,useState} from 'react';
import {PhoneScanGuide} from '@/app/components/phone-scan-guide';
import {PhoneImport} from '@/app/components/phone-import';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {receiveInboxFile,readInboxFiles,trashInboxFile,downloadInboxFile,type InboxFile} from '@/lib/file-inbox';
interface WritableFileHandle {createWritable:()=>Promise<{write:(blob:Blob)=>Promise<void>;close:()=>Promise<void>}>}
interface InboxDirectory {getFileHandle:(name:string,options:{create:boolean})=>Promise<WritableFileHandle>}
export default function ScannerPage(){
 const {t,language}=useWorkspaceLanguage();const [files,setFiles]=useState<InboxFile[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[trash,setTrash]=useState(false);
 const [cases,setCases]=useState<ClinicalCase[]>([]),[target,setTarget]=useState('');
 const refresh=async()=>setFiles(await readInboxFiles());
 useEffect(()=>{void readCases(true).then(values=>{
  setCases(values);
  const caseId=new URLSearchParams(location.search).get('case');
  if(values.some(value=>value.id===caseId&&value.status==='active'&&!value.deletedAt))setTarget(caseId!);
 }).catch(()=>{});void refresh().catch(()=>setNotice('Не удалось открыть папку приёма в браузере.'));},[]);
 async function receive(file:File){try{await receiveInboxFile(file);await refresh();setNotice('Файл сохранён в приложении. Его можно скачать на компьютер.');}catch(error){setNotice(error instanceof Error?error.message:'Не удалось сохранить файл.');throw error;}}
 async function add(list:FileList|null){if(!list)return;setBusy(true);try{for(const file of Array.from(list))await receive(file);}catch{}finally{setBusy(false);}}
 const transferLock=useRef(false);
 async function attach(file:InboxFile,create=false){
  if(busy||transferLock.current||(!create&&!target))return;
  transferLock.current=true;
  setBusy(true);
  try{
   const saved=create?await createCaseFromInboxFile(file):await attachInboxFileToCase(target,file);
   if(!confirmCaseModuleSaved(saved.id))window.location.assign('/workspace?case='+encodeURIComponent(saved.id));
  }catch(error){setNotice(error instanceof Error?error.message:'Материал не добавлен.');}
  finally{setBusy(false);transferLock.current=false;}
 }
 async function folder(){const picker=(window as Window&{showDirectoryPicker?:(options:{mode:'readwrite'})=>Promise<InboxDirectory>}).showDirectoryPicker;if(!picker){setNotice('В этом браузере используйте «Скачать»: файлы попадут в выбранную вами папку загрузок.');return;}try{const directory=await picker({mode:'readwrite'});setBusy(true);for(const file of files.filter(file=>!file.deletedAt)){const safe=file.name.replace(/[\\/:\u0000-\u001f]/g,'_')||'material';let name=safe;try{await directory.getFileHandle(name,{create:false});const dot=safe.lastIndexOf('.');const suffix='-'+crypto.randomUUID().slice(0,8);name=dot>0?safe.slice(0,dot)+suffix+safe.slice(dot):safe+suffix;}catch(error){if(!(error instanceof DOMException&&error.name==='NotFoundError'))throw error;}const handle=await directory.getFileHandle(name,{create:true}),writer=await handle.createWritable();await writer.write(file.blob);await writer.close();}setNotice('Файлы сохранены в выбранную папку компьютера.');}catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setNotice('Не удалось сохранить в папку. Скачайте нужные файлы по отдельности.');}finally{setBusy(false);}}
 return <main className="module-page" style={{maxWidth:1050,margin:'auto',padding:28,fontSize:18,lineHeight:1.7}}><Link href="/workspace">← {t('Клинические случаи')}</Link><LanguageSwitcher/><h1>{t('Сканер и передача файлов')}</h1><p>{t('Самостоятельный помощник без привязки к случаю. Подключите телефон по QR, снимайте документы и фото, передавайте видео, PDF и другие файлы на компьютер.')}</p><PhoneScanGuide desktop connection={<PhoneImport purpose="inbox" locale={language} disabled={busy} onFile={receive}/>}/><p>{t('Компьютер и телефон должны находиться в одной Wi-Fi сети. Для приёма оставьте это окно открытым. До 8 МБ на файл.')}</p><section><h2>{t('Папка приёма')}</h2><p>{t('Здесь хранятся исходные файлы в этом браузере. Они не отправляются моделям и не добавляются в случаи автоматически. Скачайте их для хранения на компьютере; эта папка не входит в резервную копию клинических случаев.')}</p><label>{t('Куда добавить материал')}<select disabled={busy} value={target} onChange={event=>setTarget(event.target.value)}><option value="">{t('Выберите активный случай')}</option>{cases.filter(c=>c.status==='active'&&!c.deletedAt).map(c=><option key={c.id} value={c.id}>{caseTitle(c,t('Клинический случай'))}</option>)}</select></label>{target&&<Link href={'/workspace?case='+encodeURIComponent(target)}>{t('Открыть выбранный случай')}</Link>}<label>{t('Добавить файлы с компьютера')}<LocalizedFileInput disabled={busy} type="file" multiple onChange={event=>{void add(event.target.files);event.target.value='';}}/></label><button disabled={busy||!files.some(file=>!file.deletedAt)} onClick={()=>void folder()}>{t('Сохранить все файлы в папку компьютера')}</button>{' '}<button disabled={busy} onClick={()=>setTrash(value=>!value)}>{t(trash?'Вернуться к файлам':'Корзина')}</button>{notice&&<p role="status">{t(notice)}</p>}{files.filter(file=>Boolean(file.deletedAt)===trash).map(file=><article key={file.id} style={{borderTop:'1px solid #d7e4db',padding:'16px 0'}}><strong>{file.name}</strong><p>{Math.ceil(file.size/1024)} KB · {new Date(file.created).toLocaleString(language)}</p>{!trash&&<button disabled={busy||!target} onClick={()=>void attach(file)}>{t('Добавить в выбранный случай')}</button>}{' '}{!trash&&<button disabled={busy} onClick={()=>void attach(file,true)}>{t('Создать случай из файла')}</button>}{' '}<button onClick={()=>downloadInboxFile(file)}>{t('Скачать')}</button>{' '}<button disabled={busy} onClick={()=>void trashInboxFile(file.id,trash).then(refresh).catch(()=>setNotice('Не удалось изменить файл.'))}>{t(trash?'Восстановить':'В корзину')}</button></article>)}{!files.some(file=>Boolean(file.deletedAt)===trash)&&<p>{t(trash?'Корзина пуста':'Пока нет принятых файлов')}</p>}</section></main>;
}
