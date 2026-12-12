'use client';
import type {LibrarySearchPlan} from '@/lib/library-search-intent';
import {LocalizedFileInput} from '@/app/components/localized-file-input';
import { useWorkspaceLanguage } from '@/app/components/workspace-language';
import { LanguageSwitcher } from '@/app/components/language-switcher';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { getAllDocuments, deleteDocument, getDocumentSourceFile, checkLibraryFolderSource, type LibraryDocument, type LibraryFileHandle, type LibraryFolderSourceState } from '@/lib/library-db';
import { importLibraryFile, vectorizeLibraryDocument, ocrLibraryDocument, indexLibraryVisuals } from '@/lib/library-import';
import {exportBookArchive,restoreBookArchive,BOOK_ARCHIVE_EXTENSION} from '@/lib/library-book-archive';
import { LibrarySuggestions } from '@/app/components/library-suggestions';
import styles from './library.module.css';
import type {CaseFile} from '@/lib/conductor';
import {reviewBeforeSending,prepareChatSend} from '@/lib/privacy-client';
import {VISUAL_INDEX_VERSION} from '@/lib/visual-embeddings';
import {readVaultDraft,writeVaultDraft} from '@/lib/local-vault';
import {readCases,attachCaseLibraryPages} from '@/lib/casebook';
import {CaseToolTarget} from '@/app/components/case-tool-target';
import {caseSourceTopic,caseLibraryQuery} from '@/lib/case-source-context';
import {pinLibraryFiles} from '@/lib/case-reference';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import {retrieveLibraryEvidence} from '@/lib/library-retrieval';
import ReactMarkdown from 'react-markdown';
interface DirectoryHandle {
    kind: 'directory';
    values: () => AsyncIterable<DirectoryHandle | ({
        kind: 'file';
    } & LibraryFileHandle)>;
}
export default function LibraryPage() {
    const { t,language } = useWorkspaceLanguage();
    const [loadedCase,setLoadedCase]=useState('');
    const [caseId,setCaseId]=useState(''),[caseContext,setCaseContext]=useState(''),[savingSource,setSavingSource]=useState(false);
    const [basket,setBasket]=useState<CaseFile[]>([]);
    const [caseQuestion,setCaseQuestion]=useState('');
    useEffect(()=>{
        let mounted=true;
        if(!caseId){setLoadedCase('');return;}
        void Promise.all([readCases(true),readVaultDraft<{query:string;files:CaseFile[];book:string}>("case-library-selection:"+caseId)]).then(([all,draft])=>{
            const current=all.find(item=>item.id===caseId&&!item.deletedAt&&item.status==='active');if(!mounted||!current)return;
            const topic=caseLibraryQuery(current),searchTopic=caseSourceTopic(current)||current.question.slice(0,350);setCaseContext(topic);setCaseQuestion(searchTopic);
            if(new URLSearchParams(window.location.search).get('case')===caseId){setQuery(draft?.query&&draft.query.length<=350?draft.query:searchTopic);setBasket(draft?.files??[]);if(draft?.book)setFocusBook(draft.book);document.getElementById('library-search')?.scrollIntoView({block:'start'});}
            setLoadedCase(caseId);
        }).catch(()=>setMessage(t('Не удалось открыть случаи. Проверьте хранилище.')));
        return()=>{mounted=false;};
    },[caseId,t]);
    function storeBasket(files:CaseFile[]){
        setBasket(files);void writeVaultDraft('case-library-selection:'+caseId,{query,files,book:focusBook}).catch(()=>setMessage(t('Не удалось сохранить результат.')));
    }
    function addSelected(){
        const files=selected.query===query?selected.files:[];
        const next=[...new Map([...basket,...files].map(file=>[JSON.stringify(file.librarySource),file])).values()];storeBasket(next);
    }
    async function returnSources(){
        if(!caseId||caseId!==loadedCase||savingSource)return;
        setSavingSource(true);setMessage('');
        try{
            const files=[...new Map([...basket,...(selected.query===query?selected.files:[])].map(file=>[JSON.stringify(file.librarySource),file])).values()];
            if(!files.length)throw Error(t('Подходящих фрагментов не найдено. Уточните вопрос или добавьте другую книгу.'));
            await attachCaseLibraryPages(caseId,await pinLibraryFiles(files));
            await writeVaultDraft("case-library-selection:"+caseId,{query,files:[],book:focusBook});
            if(!confirmCaseModuleSaved(caseId,'case-discussion'))window.location.assign('/workspace?case='+encodeURIComponent(caseId)+'#case-discussion');
        }catch(error){setMessage(error instanceof Error?error.message:t('Не удалось сохранить результат.'));}
        finally{setSavingSource(false);}
    }
    const [resolvedSearch,setResolvedSearch]=useState<{query:string;plan:LibrarySearchPlan}>();
    const [libraryOptions,setLibraryOptions]=useState({enabled:true,automatic:true,documentId:''});
    const [selected,setSelected]=useState<{query:string;files:CaseFile[]}>({query:'',files:[]});
    const [answer,setAnswer]=useState<{query:string;text:string;sources:{number:number;title:string;page:number;documentId:string}[]}|null>(null);
    const answerRequest=useRef<AbortController>();
    useEffect(()=>()=>answerRequest.current?.abort(),[]);
    const [answerBusy,setAnswerBusy]=useState(false),[answerError,setAnswerError]=useState('');
    async function askBook(){
        if(!query.trim()||answerRequest.current)return;
        setAnswerBusy(true);setAnswerError('');setAnswer(null);
        try{
            const request=new AbortController();answerRequest.current=request;
            const cleaned=await prepareChatSend({text:query,locale:language,externalSearch:false},request.signal);
            const planned=await fetch('/api/library/search-plan',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({reviewed:cleaned}),signal:request.signal});
            if(!planned.ok)throw Error(t('Не удалось получить ответ по книге. Попробуйте ещё раз.'));
            const searchResult=await planned.json();
            const searchPlan=searchResult.plan;setResolvedSearch({query,plan:searchPlan});
            const cleanQuery=cleaned.text??query;
            const evidence=libraryOptions.enabled&&libraryOptions.automatic?await retrieveLibraryEvidence(cleanQuery,{documentId:libraryOptions.documentId||undefined,searchPlan,signal:request.signal}):null;
            const files=evidence?.files??(selected.query===query?selected.files:[]);
            if(!files.length)throw Error(t('Подходящих фрагментов не найдено. Уточните вопрос или добавьте другую книгу.'));
            const reviewed=await reviewBeforeSending({text:cleanQuery,referenceFiles:files,locale:language,externalSearch:false},undefined,request.signal);
            if(reviewed.text!==cleanQuery){setQuery(reviewed.text??'');throw Error(t('Текст для отправки обновился. Проверьте его и повторите отправку.'));}
            const response=await fetch('/api/library/answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({reviewed,search:searchResult.search}),signal:request.signal});
            if(response.status===422)throw Error(t('Подходящих фрагментов не найдено. Уточните вопрос или добавьте другую книгу.'));
            if(!response.ok)throw Error(t('Не удалось получить ответ по книге. Попробуйте ещё раз.'));
            setAnswer({...await response.json(),query});
        }catch(error){setAnswerError(t(error instanceof Error?error.message:'Ошибка ответа')); }
        finally{answerRequest.current=undefined;setAnswerBusy(false);}
    }
    const [folderStates,setFolderStates]=useState<Record<string,LibraryFolderSourceState>>({});
    const [storageEstimate,setStorageEstimate]=useState<{usage:number;quota:number}|null>(null);
    const [books, setBooks] = useState<LibraryDocument[]>([]), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [query, setQuery] = useState('');
    const [focusBook,setFocusBook]=useState(''),[focusPage,setFocusPage]=useState('1');
    useEffect(()=>{const params=new URLSearchParams(window.location.search);setFocusBook(params.get('book')??'');const page=params.get('page');if(page&&/^\d+$/.test(page))setFocusPage(page);},[]);
    const cancel = useRef<AbortController>();
    const folder = useRef<HTMLInputElement>(null);
    const archivePicker = useRef<HTMLInputElement>(null);
    const archiveUrl = useRef<string | null>(null);
    const [preparedArchive,setPreparedArchive]=useState<{url:string;name:string}|null>(null);
    const refresh = async () => { const docs=await getAllDocuments();setBooks(docs);
      const folderRows=await Promise.all(docs.filter(doc=>doc.storage==='folder').map(async doc=>[doc.id,await checkLibraryFolderSource(doc)] as const));
      setFolderStates(Object.fromEntries(folderRows));
      try{const estimate=await navigator.storage?.estimate();setStorageEstimate(estimate&&typeof estimate.usage==='number'&&typeof estimate.quota==='number'?{usage:estimate.usage,quota:estimate.quota}:null);}catch{setStorageEstimate(null);}
      window.dispatchEvent(new Event('concilium-library-changed')); if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('concilium-library');
        channel.postMessage('changed');
        channel.close();
    } };
    useEffect(() => { void refresh().catch(() => setMessage(t("Хранилище библиотеки недоступно в этом браузере."))); return () => cancel.current?.abort(); }, []);
    useEffect(()=>()=>{if(archiveUrl.current)URL.revokeObjectURL(archiveUrl.current);},[]);
    const [visualProgress,setVisualProgress]=useState<{id:string;done:number;total:number}>();
    async function fullIndex(id:string,isPdf=true){
        const controller=new AbortController();cancel.current=controller;
        if(isPdf)await indexLibraryVisuals(id,setMessage,controller.signal,(done,total)=>setVisualProgress({id,done,total}));
        await vectorizeLibraryDocument(id,setMessage,controller.signal);
    }
    async function completeBook(id:string){
        setBusy(true);try{await fullIndex(id);setMessage(t('Полный индекс книги готов.'));}catch(error){setMessage(cancel.current?.signal.aborted?t('Обработка книги отменена.') : t('Книга сохранена. Смысловой индекс сейчас недоступен; доступен поиск по словам.'));}finally{await refresh();setBusy(false);}
    }
    async function index(id: string) { const controller = new AbortController(); cancel.current = controller; await vectorizeLibraryDocument(id, setMessage, controller.signal); }
    async function add(files: FileList | null, handles?: Map<File, LibraryFileHandle>) { if (!files?.length)
        return; setBusy(true); let count = 0, duplicates=0, unverified=0; const errors: string[] = []; try {
        for (const file of Array.from(files).filter(file => /\.(pdf|txt|md)$/i.test(file.name))) {
            try {
                setMessage(`Читаем ${file.name}…`);
                const controller=new AbortController();cancel.current=controller;
                const {document:doc,alreadyPresent,fingerprintChecked}=await importLibraryFile(file, setMessage, handles?.get(file),controller.signal);
                if(alreadyPresent){duplicates++;continue;}
                count++;if(!fingerprintChecked)unverified++;
                await refresh();
                try {
                    await fullIndex(doc.id,/\.pdf$/i.test(file.name));
                }
                catch (error) {
                    errors.push(`${file.name}: ${cancel.current?.signal.aborted?t('Обработка книги отменена.') : t('Книга сохранена. Смысловой индекс сейчас недоступен; доступен поиск по словам.')}`);
                    if(cancel.current?.signal.aborted)break;
                }
            }
            catch (error) {
                errors.push(`${file.name}: ${cancel.current?.signal.aborted?t('Обработка книги отменена.'):error instanceof Error ? error.message : t("Ошибка чтения")}`);
                if(cancel.current?.signal.aborted)break;
            }
        }
        await refresh();
        setMessage([`Добавлено книг: ${count}.`,duplicates?`Уже есть в библиотеке (повторно не загружены): ${duplicates}.`:'',unverified?`Файлов без проверки целостности: ${unverified}.`:'', ...errors].filter(Boolean).join('\n'));
    }
    finally {
        setBusy(false);
    } }
    async function chooseFolder() {
        const picker = (window as Window & {
            showDirectoryPicker?: () => Promise<DirectoryHandle>;
        }).showDirectoryPicker;
        if (!picker) {
            folder.current?.click();
            return;
        }
        try {
            const dir = await picker();
            const handles = new Map<File, LibraryFileHandle>();
            async function read(directory: DirectoryHandle) { for await (const item of directory.values()) {
                if (item.kind === 'directory')
                    await read(item);
                else {
                    const file = await item.getFile();
                    if (/\.(pdf|txt|md)$/i.test(file.name))
                        handles.set(file, item);
                }
            } }
            await read(dir);
            const transfer = new DataTransfer();
            for (const file of handles.keys())
                transfer.items.add(file);
            await add(transfer.files, handles);
        }
        catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError'))
                setMessage(t("Не удалось прочитать папку. Выберите книги отдельными файлами."));
        }
    }
    async function vectorize(id: string) { setBusy(true); try {
        await index(id);
        await refresh();
        setMessage(t("Смысловой индекс готов."));
    }
    catch (error) {
        setMessage(cancel.current?.signal.aborted?t('Обработка книги отменена.') : t('Книга сохранена. Смысловой индекс сейчас недоступен; доступен поиск по словам.'));
    }
    finally {
        setBusy(false);
    } }
    async function ocrBook(id:string){
        setBusy(true);const controller=new AbortController();cancel.current=controller;
        try{await ocrLibraryDocument(id,setMessage,controller.signal);await refresh();setMessage(t('OCR завершён. Для поиска по смыслу продолжите смысловой индекс.'));}
        catch(error){setMessage(error instanceof Error?error.message:t('Ошибка OCR'));await refresh();}
        finally{setBusy(false);}
    }
    async function backupBook(book: LibraryDocument){
        setBusy(true);
        const controller=new AbortController();cancel.current=controller;
        setMessage(t('Проверяем книгу…'));
        try{
            const archive=await exportBookArchive(book.id,{signal:controller.signal,onProgress:(done,total)=>setMessage(`${t('Проверяем книгу…')} ${Math.round(done/total*100)}%`)});
            if(archiveUrl.current)URL.revokeObjectURL(archiveUrl.current);
            const url=URL.createObjectURL(archive);
            const name=book.name.replace(/[^\p{L}\p{N}._-]/gu,'_')+BOOK_ARCHIVE_EXTENSION;
            archiveUrl.current=url;setPreparedArchive({url,name});
            const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();
            setMessage(t('Архив книги подготовлен локально. Если браузер заблокировал скачивание, используйте ссылку ниже. Файл содержит оригинал и извлечённый текст.'));
        }catch(error){setMessage(controller.signal.aborted?t('Обработка книги отменена.'):error instanceof Error?error.message:t('Не удалось создать архив книги.'));}
        finally{setBusy(false);}
    }
    async function restoreBackup(file:File|undefined){
        if(!file)return;
        setBusy(true);
        const controller=new AbortController();cancel.current=controller;
        setMessage(t('Проверяем книгу…'));
        try{
            const restored=await restoreBookArchive(file,{signal:controller.signal,onProgress:(done,total)=>setMessage(`${t('Проверяем книгу…')} ${Math.round(done/total*100)}%`)});
            await refresh();
            setMessage(restored.alreadyPresent?t('Эта книга уже есть в библиотеке. Повторная загрузка не нужна.'):
              t('Книга, оригинал, текст страниц и текстовый индекс восстановлены. Индекс изображений можно пересчитать отдельной кнопкой.'));
        }catch(error){setMessage(controller.signal.aborted?t('Обработка книги отменена.'):error instanceof Error?error.message:t('Не удалось восстановить архив книги.'));}
        finally{setBusy(false);}
    }
    async function original(book: LibraryDocument) { try {const file = await getDocumentSourceFile(book.id); if (!file) {
        setMessage(t("Оригинал этой книги не сохранён."));
        return;
    } const url = URL.createObjectURL(file); const anchor = document.createElement('a'); anchor.href = url; anchor.download = book.name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }catch{setMessage(t("Не удалось открыть оригинал."));} }
    return <main className={styles.page}><Link href="/workspace">{t("← К случаям")}</Link><LanguageSwitcher/><h1>{t("Личная библиотека")}</h1><CaseToolTarget value={caseId} onChange={setCaseId} disabled={savingSource||answerBusy}/>{caseId&&<p><Link href={"/workspace?case="+encodeURIComponent(caseId)+"#case-discussion"}>{t("Вернуться к обсуждению")}</Link></p>}<p className={styles.instruction}>{t('Загрузите книгу, задайте вопрос и получите ответ с проверяемыми источниками. Текст, таблицы и изображения подбираются автоматически.')}</p><section><h2>{t("Книги из файлов или папки компьютера")}</h2><details><summary>{t("Как это работает")}</summary><p>{t("Выберите файлы для хранения в браузере или подключите папку компьютера. В Chrome/Edge оригиналы из подключённой папки остаются на диске, а в браузере сохраняется поисковый индекс. В Safari выбор папки добавляет копии книг в браузер. Изменения в папке требуют повторного импорта.")}</p></details><div className={styles.actions}><label>{t("Добавить книги")}<LocalizedFileInput type="file" multiple accept=".pdf,.txt,.md" disabled={busy} onChange={event => { void add(event.target.files); event.target.value = ''; }}/></label><input type="file" ref={folder} hidden multiple {...{ webkitdirectory: '', directory: '' }} onChange={event => { void add(event.target.files); event.target.value = ''; }}/><button disabled={busy} onClick={() => void chooseFolder()}>{t("Выбрать папку с книгами")}</button><input type="file" accept={BOOK_ARCHIVE_EXTENSION} ref={archivePicker} hidden onChange={event=>{void restoreBackup(event.target.files?.[0]);event.target.value='';}}/><button type="button" disabled={busy} onClick={()=>archivePicker.current?.click()}>{t('Восстановить архив книги')}</button>{busy && <button onClick={() => cancel.current?.abort()}>{t("Приостановить обработку книги")}</button>}</div><p>{t("PDF, включая сканы, TXT, Markdown · до 250 МБ на книгу. Текст извлекается и индексируется локально. Внешняя модель получает только выбранные вами фрагменты после проверки отправки.")}</p><details><summary>{t("Хранение и резервная копия")}</summary><p>{t("Книги доступны в этом браузере на этом адресе приложения. Очистка данных браузера удаляет библиотеку; сохраняйте оригиналы в папке компьютера.")}</p><p>{t('Архив книги до 250 МБ включает оригинал и сохранённый текст для поиска. Создаётся на вашем устройстве. Иллюстрации можно проиндексировать после переноса.')}</p></details></section>{message && <p role="status" className={styles.status}>{t(message)}</p>}{preparedArchive&&<p><a href={preparedArchive.url} download={preparedArchive.name}>{t('Скачать подготовленный архив книги')}</a></p>}<section><h2>{t("Мои книги ·")}{' '}{books.length}</h2>{storageEstimate&&<p>{t('Хранилище браузера (все данные этого приложения):')} {Math.round(storageEstimate.usage/1024/1024*10)/10} / {Math.round(storageEstimate.quota/1024/1024)} {t('МБ использовано и доступно по оценке браузера. Это не только книги.')}</p>}{!books.length && <p>{t("Библиотека пока пуста. Добавьте книгу, чтобы приложение могло предлагать её в разборах.")}</p>}{books.map(book => <article key={book.id}><h3>{book.name}</h3>{book.storage==='folder'&&folderStates[book.id]==='modified'&&<p role="alert">{t('Исходная книга в папке изменилась. Старый индекс исключён из автоматического поиска. Загрузите новую версию книги, старую запись можно удалить отдельно.')}</p>}{book.storage==='folder'&&folderStates[book.id]==='unavailable'&&<p role="alert">{t('Исходная книга из папки недоступна. Старый индекс исключён из автоматического поиска. Подключите папку повторно.')}</p>}{book.storage==='folder'&&folderStates[book.id]==='unverified'&&<p>{t('Для этого ранее добавленного файла не сохранена дата версии. Повторный импорт позволит отслеживать изменения.')}</p>}<p>{book.storage === 'folder' ? t("Оригинал в папке компьютера") : t("Копия в браузере")} · {book.chunksCount}{' '}{t("фрагментов ·")}{' '}{Math.round(book.size / 1024 / 1024 * 10) / 10}{' '}{t("МБ ·")}{' '}{book.vectorized ? t("Смысловой индекс готов") : t("Поиск по словам; смысловой индекс можно продолжить")}</p>{book.imagesIndexed&&book.visualIndexVersion===VISUAL_INDEX_VERSION&&<p>{t('Индекс изображений готов: страницы и области иллюстраций доступны для поиска.')}</p>}{(visualProgress?.id===book.id||book.visualPagesProcessed!==undefined)&&<p className={styles.status}>{t('Обработано страниц:')} {visualProgress?.id===book.id?visualProgress.done:book.visualPagesProcessed} / {visualProgress?.id===book.id?visualProgress.total:book.pageCount??'…'}</p>}{Boolean(book.ocrMissingPages?.length)&&<p>{t('Некоторые страницы не распознаны OCR: доступны изображения, текстовый поиск по ним неполон.')}</p>}{book.pageCount!==undefined&&<p className={styles.instruction}>{t('Страниц PDF:')} {book.pageCount} · {t('Страниц с текстом:')} {book.textPages??'—'}. {book.textPages!==undefined&&book.textPages<book.pageCount&&t('Часть страниц содержит мало текста: проверьте сканы, рисунки и таблицы через просмотр страницы. Для сканов доступен OCR.')}</p>}<div className={styles.actions}><button type="button" onClick={()=>{setFocusBook(book.id);if(caseQuestion)setQuery(caseQuestion);document.getElementById('library-search')?.scrollIntoView({behavior:'smooth'});}}>{t(caseId?'Найти по теме случая':'Работать с книгой')}</button><button disabled={busy} onClick={() => void original(book)}>{t("Скачать оригинал")}</button><button type="button" disabled={busy} onClick={()=>void backupBook(book)}>{t('Сохранить архив книги')}</button>{/\.pdf$/i.test(book.name)&&(book.visualIndexVersion!==VISUAL_INDEX_VERSION||!book.imagesIndexed)&&<button className={styles.primaryAction} disabled={busy} onClick={()=>void completeBook(book.id)}>{t('Полный индекс · текст и изображения')}</button>}{/\.pdf$/i.test(book.name)&&<button disabled={busy} onClick={()=>void ocrBook(book.id)}>{t('Распознать сканы книги · OCR')}</button>}{!book.vectorized && <button disabled={busy} onClick={() => void vectorize(book.id)}>{t("Продолжить смысловой индекс")}</button>}<button className={styles.removeAction} disabled={busy} onClick={() => { if (window.confirm(t(`Удалить «${book.name}» из браузерной библиотеки? Оригинал на компьютере останется.`)))
        void deleteDocument(book.id).then(refresh).catch(() => setMessage(t("Не удалось удалить книгу."))); }}>{t("Удалить из браузера")}</button></div></article>)}</section><section id="library-search"><h2>{t("Поиск по библиотеке")}</h2><label>{t("Врачебный вопрос")}<input disabled={answerBusy} value={query} onChange={event => {setQuery(event.target.value);setAnswer(null);setAnswerError('');}} placeholder={t("Например: диагностика плеврального выпота")}/></label><p>{t('Задайте вопрос и нажмите «Ответить по книге». Приложение само подберёт текст, таблицы и изображения. Ручной выбор доступен при отключении автоматического подбора.')}</p><LibrarySuggestions caseId={caseId} searchPlan={resolvedSearch?.query===query?resolvedSearch.plan:undefined} onOptionsChange={setLibraryOptions} initialPage={focusPage} initialDocumentId={focusBook} context={caseContext} query={query} disabled={answerBusy} onSelectionChange={(files,question)=>setSelected({query:question,files})}/>{caseId&&<section aria-label={t('Добавить в случай и вернуться')}><p>{t('Выбрано фрагментов:')} {new Set([...basket,...(selected.query===query?selected.files:[])].map(file=>JSON.stringify(file.librarySource))).size}</p>{basket.map(file=><p key={JSON.stringify(file.librarySource)}>{file.librarySource?.title} · PDF {file.librarySource?.page} <button disabled={savingSource} onClick={()=>storeBasket(basket.filter(item=>item!==file))}>{t('Удалить')}</button></p>)}<button type="button" disabled={savingSource||!selected.files.length||selected.query!==query} onClick={addSelected}>{t('Добавить выбранные фрагменты')}</button><button type="button" disabled={savingSource||caseId!==loadedCase||(!basket.length&&(!selected.files.length||selected.query!==query))} onClick={()=>void returnSources()}>{t('Добавить в случай и вернуться')}</button></section>}<button type="button" disabled={answerBusy||!query.trim()||!libraryOptions.enabled||(!libraryOptions.automatic&&(selected.query!==query||!selected.files.length))} onClick={()=>void askBook()}>{t(answerBusy?'Готовим ответ по книге…':(libraryOptions.automatic?'Ответить по книге':'Ответить по выбранным страницам'))}</button><p>{t('Предпросмотр и чтение — локально. По кнопке «Ответить по книге» выполняются платные запросы через OpenRouter: уточнение обезличенного вопроса, затем ответ по страницам после вашей проверки.')}</p>{answerError&&<p role="alert">{answerError}</p>}{answer?.query===query&&<article><h3>{t('Ответ по книге')}</h3><ReactMarkdown>{answer.text}</ReactMarkdown><ul>{answer.sources.map(source=><li key={source.number}>[{source.number}] <Link target="_blank" href={`/library?book=${encodeURIComponent(source.documentId)}&page=${source.page}`}>{source.title} · {t('Страница PDF')} {source.page}</Link></li>)}</ul></article>}</section></main>;
}
