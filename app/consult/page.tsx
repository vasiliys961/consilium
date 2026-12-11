'use client';
import {MODELS} from '@/lib/cost';
import {readVaultDraft,writeVaultDraft,registerVaultFlush} from '@/lib/local-vault';
import {useCaseSessionGuard} from '@/app/components/case-session-guard';

import {LocalWhisperInput} from '@/app/components/local-whisper-input';
import {insertLocalDictation} from '@/lib/local-dictation';
import {PhoneImport} from '@/app/components/phone-import';
import {prepareImage} from '@/lib/media-intake';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CitationContent } from '@/app/components/citation-content';
import { useWorkspaceLanguage } from '@/app/components/workspace-language';
import { requestStreamedJson } from '@/lib/analysis-stream';
import { recordConsultQuestion } from '@/lib/consult-recording';
import {consumeCopilotConsultDraft} from '@/lib/copilot-consult-handoff';
import {readCases,caseTitle,openNewCase,persistConsultationHandoff,type ClinicalCase} from '@/lib/casebook';
import {suggestClinicalCase} from '@/lib/consult-case-suggestion';
import {copilotText} from '@/lib/copilot-i18n';
import { LOCALES, parseLocale, type Locale } from '@/lib/locale';
import { cleanChatText } from '@/lib/privacy-chat';
import { prepareChatSend, reviewBeforeSending } from '@/lib/privacy-client';
import {
  CONSULT_MODELS, REVIEW_MARKER, reviewModelFor, deepeningEstimate, consultationEstimate, type ConsultDepth, type ConsultModel, type ConsultReply, type ConsultStage,
} from '@/lib/specialist-options';
import {
  ANSWER_MARKER, QUESTION_LIMIT, QUESTION_MARKER, SPECIALIST_PROFILES, consultationTranscript,
  latestQuestion, TRANSCRIPT_LIMIT, type SpecialistId,
} from '@/lib/specialist-profiles';
import { WORKSPACE_LANGUAGES, type WorkspaceLanguage } from '@/lib/workspace-i18n';
import styles from './consult.module.css';

type Turn = ConsultReply & { question: string; transcript: string; verification?: ConsultReply };
type Dialogue = { transcript: string; turns: Turn[] };
type Action = { kind: 'ask' | 'transcribe' } | { kind: 'verify'; index: number };
const EMPTY_DIALOGUE: Dialogue = { transcript: '', turns: [] };

function AnswerMarkdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const openingFence = /^\s*```(?:markdown|md)?[ \t]*\r?\n/i;
  const content = openingFence.test(text) ? text.replace(openingFence, '').replace(/\r?\n```[ \t]*$/, '') : text;
  const rendered = streaming ? content.replace(/(^|[ \t\n])\*\*([^*\r\n]*?)\*?$/, '$1$2') : content;
  return <div dir="auto" className={styles.markdown}>
    <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['img', 'a', 'input']} unwrapDisallowed>{rendered}</Markdown>
  </div>;
}

function ReplyContent({ reply }: { reply: ConsultReply }) {
  const { t } = useWorkspaceLanguage();
  return <>
    <AnswerMarkdown text={reply.text} />
    <p className={styles.hint} role="note">{t(reply.model===MODELS.haiku?'Учебный режим · Haiku 5.5. Те же сценарии станции; мнения консилиума — перспективы одной модели. Результат требует проверки врачом.':'Результат — черновик. Проверяйте диагнозы, дозы, противопоказания и ссылки.')}</p>
    <small>
      {CONSULT_MODELS.find(item => item.id === reply.model)?.label ?? reply.model}
      {reply.depth && ` · ${t(reply.depth === 'brief' ? 'Кратко' : 'Развёрнуто')}`}
      {reply.usageComplete && ` · ≈ $${reply.cost.toFixed(4)}`}
    </small>
    {!!reply.sources.length && <details open className={styles.sources}>
      <summary>{t('Источники для проверки')} · {reply.sources.length}</summary>
      <ol>
        {reply.sources.map(source => <li key={source.pmid ?? source.url ?? source.title}>
          {source.url?.startsWith('https://') ?
            <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> : source.title}
          {source.year && ` · ${source.year}`}
          <CitationContent citation={source} />
        </li>)}
      </ol>
    </details>}
    {!reply.sources.length && <p className={styles.hint}>{t('В ответе нет материалов академического поиска.')}</p>}
  </>;
}

export default function ConsultPage() {
  const router=useRouter();
  const [training,setTraining]=useState(false);
  useEffect(()=>setTraining(/(?:^|;\s*)consilium-training=1(?:;|$)/.test(document.cookie)),[]);
  const { language, setLanguage, t } = useWorkspaceLanguage();
  const [specialty, setSpecialty] = useState<SpecialistId>('universal');
  const [answerLanguage, setAnswerLanguage] = useState<Locale>();
  const [model, setModel] = useState<ConsultModel>('auto');
  const [depth, setDepth] = useState<ConsultDepth>('brief');
  const [academic, setAcademic] = useState(true);
  const [dialogues, setDialogues] = useState<Partial<Record<SpecialistId, Dialogue>>>({});
  const [drafts, setDrafts] = useState<Partial<Record<SpecialistId, string>>>({});
  const [pending, setPending] = useState('');
  const [preview, setPreview] = useState('');
  const [stage, setStage] = useState<ConsultStage>('answering');
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [action, setAction] = useState<Action>();
  const [working, setWorking] = useState(false);
  const [mic, setMic] = useState<'opening' | 'recording'>();
  const [clip, setClip] = useState<string>();
  const [editedCopy, setEditedCopy] = useState<{ original: string; text: string }>();
  const [sourceCaseId,setSourceCaseId]=useState<string>();
 useCaseSessionGuard(sourceCaseId);
  const [destinationCases,setDestinationCases]=useState<ClinicalCase[]|null>(null);
  async function chooseCaseDestination(){
    try{setDestinationCases((await readCases()).filter(item=>item.status==='active'&&!item.deletedAt));}
    catch{setError('Не удалось открыть список случаев.');}
  }

  type Attachment={id:string;specialty:SpecialistId;name:string;file?:import('@/lib/conductor').CaseFile;status:string;selected:boolean};
  const [attachments,setAttachments]=useState<Attachment[]>([]);
  const [showAttachmentMenu,setShowAttachmentMenu]=useState(false);
  const chosenAttachments=attachments.filter(a=>a.specialty===specialty&&a.selected&&a.file);
  const attachmentPreview=undefined;
  const [preparedDocuments,setPreparedDocuments]=useState<Partial<Record<SpecialistId,boolean>>>({});
  const [photos, setPhotos] = useState<Partial<Record<SpecialistId, string[]>>>({});
  const photoInput = useRef<HTMLInputElement>(null);
  const photoPreparing = useRef(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [localVoiceBusy,setLocalVoiceBusy]=useState(false);
  const localSpeechTarget=useRef({specialty,original:'',cursor:0});
  const [attachmentBusy,setAttachmentBusy]=useState(false);
  const [casePromptDismissed,setCasePromptDismissed]=useState<Partial<Record<SpecialistId,boolean>>>({});

  const controller = useRef<AbortController>();
  const recording = useRef<AbortController>();
  const stopRecording = useRef<() => void>();
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const documentInput=useRef<HTMLInputElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const question = drafts[specialty] ?? '';
  const dialogue = dialogues[specialty] ?? EMPTY_DIALOGUE;
  const offerCase= !casePromptDismissed[specialty]&&suggestClinicalCase(question,dialogue.turns.length,Boolean(attachmentPreview)||Boolean(preparedDocuments[specialty]));
  const profile = SPECIALIST_PROFILES.find(item => item.id === specialty)!;
  const busy = Boolean(action || mic || photoBusy || attachmentBusy || localVoiceBusy);
  const attachedPhotos = [...(photos[specialty] ?? []),...chosenAttachments.flatMap(a=>a.file?.image?[a.file.image]:[])];
  const original = question.trim() ? consultationTranscript(dialogue.transcript, [question,...chosenAttachments.flatMap(a=>a.file?.text?['Document excerpt · '+a.name+'\n'+a.file.text.slice(0,6000)]:[])].join('\n\n')) : '';
  const edited = editedCopy?.original === original ? editedCopy.text : undefined;
  const automatic = useMemo(() => cleanChatText(original), [original]);
  const outgoing = useMemo(() => edited === undefined ? automatic : cleanChatText(edited), [automatic, edited]);
  const outgoingQuestion = latestQuestion(outgoing.text);
  const stageText = stage === 'planning' ? 'Уточняем контекст вопроса…'
    : stage === 'searching' ? 'Ищем клинические источники…'
    : action?.kind === 'verify' ? 'Проверяем ответ…' : 'Готовим ответ…';

  useEffect(()=>{
    // Opus Copilot leaves a short, local draft only. The physician reviews it
    // before the specialist's ordinary consent and model action.
    const received=consumeCopilotConsultDraft();
    if(received){
      if(received.caseId){void readCases().then(values=>{if(!values.some(v=>v.id===received.caseId&&v.status==='active')){setSourceCaseId(undefined);setDrafts({});}});}
      setSpecialty(received.specialty);
      setSourceCaseId(received.caseId);
      setDrafts(current=>({...current,[received.specialty]:current[received.specialty]?.trim()||received.text}));
      promptInput.current?.focus();
    }
  },[]);

  useEffect(() => {
    const statusRequest = new AbortController();
    void fetch('/api/status', { signal: statusRequest.signal })
      .then(response => response.ok ? response.json() : { configured: false })
      .then(value => setConfigured(Boolean(value.configured)))
      .catch(() => { if (!statusRequest.signal.aborted) setConfigured(false); });
    return () => {
      statusRequest.abort();
      controller.current?.abort();
      recording.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (conversation.current && action?.kind !== 'verify') {
      conversation.current.scrollTop = conversation.current.scrollHeight;
    }
  }, [specialty, dialogue.turns.length, action?.kind, pending, preview]);

  const [draftLoaded,setDraftLoaded]=useState(false);
  const draftRef=useRef({drafts,dialogues,attachments,specialty,model,depth,academic});draftRef.current={drafts,dialogues,attachments,specialty,model,depth,academic};
  useEffect(()=>{let active=true;void readVaultDraft<typeof draftRef.current>('consult').then(value=>{
    if(!active)return;if(value){if(value.model===MODELS.opus||value.model===MODELS.sonnet||value.model==='auto')setModel(value.model);if(value.depth==='brief'||value.depth==='detailed')setDepth(value.depth);if(typeof value.academic==='boolean')setAcademic(value.academic);setDrafts(old=>({...value.drafts,...old}));setDialogues(old=>({...value.dialogues,...old}));setAttachments(old=>old.length?old:value.attachments??[]);if(SPECIALIST_PROFILES.some(p=>p.id===value.specialty))setSpecialty(value.specialty);}setDraftLoaded(true);
  }).catch(()=>setError('Could not restore local draft / Не удалось восстановить локальный черновик'));return()=>{active=false;};},[]);
  useEffect(()=>{if(!draftLoaded)return;void writeVaultDraft('consult',draftRef.current).catch(()=>setError('Draft not saved / Черновик не сохранён'));},[draftLoaded,drafts,dialogues,attachments,specialty,model,depth,academic]);
  useEffect(()=>registerVaultFlush(async()=>{if(draftLoaded)await writeVaultDraft('consult',draftRef.current);}),[draftLoaded]);
  async function execute(next: Action) {
    if (controller.current || recording.current || photoPreparing.current || configured === false) return;
    const turn = next.kind === 'verify' ? dialogue.turns[next.index] : undefined;
    const text = next.kind === 'ask' ? edited ?? original
      : turn ? turn.transcript + REVIEW_MARKER + turn.text : '';
    if (next.kind === 'transcribe' ? !clip : !text) return;

    const images = next.kind === 'ask' ? attachedPhotos : [];
    if(images.length>2){setError('Select at most two images / Выберите не более двух снимков');return;}
    const request = new AbortController();
    controller.current = request;
    setError('');
    setAction(next);
    try {
      const voice = next.kind === 'transcribe';
      const locale = answerLanguage ?? language;
      const reviewed = voice
        ? await reviewBeforeSending({ speech: { audio: clip }, locale, externalSearch: false }, 'chat-audio')
        : images.length ? await reviewBeforeSending({
            text: outgoing.text, locale, sourceLocale: language, externalSearch: academic,
            files: images.map((image, index) => ({ name: `photo-${index + 1}.jpg`, image })),
          })
        : await prepareChatSend({ text, locale, sourceLocale: language, externalSearch: academic }, request.signal);
      request.signal.throwIfAborted();
      const approvedText = reviewed.text ?? '';
      const approvedQuestion = next.kind === 'ask' ? latestQuestion(approvedText) : '';
      if (next.kind === 'ask' && !approvedQuestion) {
        setError('Добавьте вопрос к отправляемому тексту.');
        return;
      }
      if (images.length && !reviewed.files?.some(file => file.image)) {
        setError('Фото не прошло проверку. Проверьте изображение или уберите вложение для текстового вопроса.');
        return;
      }
      if (next.kind === 'ask' && !images.length && approvedText !== outgoing.text) {
        setEditedCopy({ original, text: approvedText });
        setError('Текст для отправки обновился. Проверьте его и повторите отправку.');
        return;
      }
      setPending(approvedQuestion);
      setWorking(true);
      const result = await requestStreamedJson<ConsultReply>('/api/specialist-chat', {
        specialty, reviewed, intent: next.kind, model: training ? 'auto' : turn ? reviewModelFor(turn.model) : model,
        depth: turn ? 'detailed' : depth,
      }, {
        signal: request.signal,
        onProgress: event => {
          const phase = event.stage;
          if (!request.signal.aborted && event.event === 'consult.stage' &&
            (phase === 'planning' || phase === 'searching' || phase === 'answering')) setStage(phase);
        },
        onPreview: value => { if (!request.signal.aborted) setPreview(value); },
      });
      request.signal.throwIfAborted();

      if (next.kind === 'transcribe') {
        setDrafts(current => ({
          ...current,
          [specialty]: [current[specialty]?.trim(), result.text].filter(Boolean).join('\n').slice(0, QUESTION_LIMIT),
        }));
        setClip(undefined);
      } else if (next.kind === 'verify') {
        setDialogues(current => ({
          ...current, [specialty]: {
            ...dialogue, turns: dialogue.turns.map((item, index) =>
              index === next.index ? { ...item, verification: result } : item),
          },
        }));
      } else {
        setDialogues(current => ({
          ...current, [specialty]: {
            transcript: (approvedText.startsWith(QUESTION_MARKER) ? approvedText : QUESTION_MARKER + approvedText) + ANSWER_MARKER + result.text,
            turns: [...dialogue.turns, { ...result, question: approvedQuestion, transcript: approvedText }],
          },
        }));
        setDrafts(current => ({ ...current, [specialty]: '' }));
        setEditedCopy(undefined);
        setPhotos(current => ({ ...current, [specialty]: [] }));
      }
    } catch (failure) {
      if (request.signal.aborted) return;
      if (failure instanceof Error && failure.message === t('Отправка отменена врачом.')) return;
      setError(next.kind === 'transcribe' ? 'Не удалось расшифровать запись.'
        : next.kind === 'verify' ? 'Не удалось проверить ответ.'
        : 'Не удалось получить ответ. Вопрос остался в поле ввода.');
    } finally {
      controller.current = undefined;
      setPending('');
      setPreview('');
      setStage('answering');
      setWorking(false);
      setAction(undefined);
    }
  }

  async function attachPhoto(file: File) {
    if (controller.current || recording.current || photoPreparing.current)
      throw Error('Дождитесь завершения текущего действия.');
    if (!file.type.startsWith('image/') || file.size > 8_000_000 || attachedPhotos.length >= 2)
      throw Error('Можно добавить до двух изображений размером до 8 МБ каждое.');
    photoPreparing.current = true;
    setPhotoBusy(true);
    setError('');
    try {
      const image = await prepareImage(file);
      setPhotos(current => ({ ...current, [specialty]: [...(current[specialty] ?? []), image] }));
    } finally {
      photoPreparing.current = false;
      setPhotoBusy(false);
    }
  }

  function photoError(failure: unknown) {
    setError(failure instanceof Error ? failure.message : 'Фото не удалось добавить.');
  }

  async function prepareLocalDocument(file?:File){
    if(!file)return;
    setError('');setAttachmentBusy(true);const id=crypto.randomUUID();const owner=specialty;
    try{
      if(file.size>8*1024*1024)throw Error('File exceeds 8 MB / Файл больше 8 МБ');
      if(!/\.(pdf|docx|xlsx|txt|md|csv|png|jpe?g)$/i.test(file.name))throw Error('Unsupported file format / Формат не поддерживается');
      const {prepareFile}=await import('@/lib/case-intake');
      const prepared=await prepareFile(file);
      const status=prepared.image?'Image attached · review before sending / Снимок прикреплён · проверьте перед отправкой':prepared.text?.trim()?'Text extracted locally / Текст извлечён локально':'No text extracted. Scanned PDFs need OCR, which is unavailable here. / Текст не извлечён. Для скана PDF нужен OCR, здесь он недоступен.';
      setAttachments(old=>[...old,{id,specialty:owner,name:file.name,file:prepared,status,selected:false}]);
    }catch(e){setAttachments(old=>[...old,{id,specialty:owner,name:file.name,status:e instanceof Error?e.message:'Could not read file / Не удалось прочитать файл',selected:false}]);}
    finally{setAttachmentBusy(false);}
  }

  const transferInFlight=useRef(false),createdTransferCase=useRef('');
  async function continueInClinicalCase(targetId?:string){
    if(transferInFlight.current)return;
    if(!question.trim()&&!dialogue.turns.length&&!chosenAttachments.length){setError(t('Сначала сформулируйте вопрос.'));return;}
    transferInFlight.current=true;setAttachmentBusy(true);setError('');
    try{
      const values=await readCases();const id=targetId||createdTransferCase.current;const target=id?values.find(c=>c.id===id):await openNewCase(values);
      if(!targetId&&target)createdTransferCase.current=target.id;
      if(!target)throw Error('Case unavailable / Случай недоступен');
      await persistConsultationHandoff(target.id,question||dialogue.turns.at(-1)?.question||'',dialogue.turns,chosenAttachments.flatMap(a=>a.file?[a.file]:[]));
      router.push('/workspace?case='+encodeURIComponent(target.id)+(target.question&&question&&target.question!==question?'#consult-handoff':'#saved-results'));
    }catch(e){setError(e instanceof Error?e.message:'Transfer failed / Передача не удалась');}
    finally{setAttachmentBusy(false);transferInFlight.current=false;}
  }

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (outgoingQuestion) void execute({ kind: 'ask' });
  }

  async function toggleRecording() {
    if (stopRecording.current) {
      stopRecording.current();
      return;
    }
    if (recording.current || controller.current) return;
    const request = new AbortController();
    recording.current = request;
    setError('');
    setMic('opening');
    try {
      const finish = await recordConsultQuestion(request.signal, value => {
        recording.current = undefined;
        stopRecording.current = undefined;
        setMic(undefined);
        if (value) setClip(value);
        else setError('Не удалось записать голос. Проверьте доступ к микрофону.');
      });
      if (recording.current === request) {
        stopRecording.current = finish;
        setMic('recording');
      }
    } catch {
      if (request.signal.aborted) return;
      recording.current = undefined;
      setMic(undefined);
      setError('Не удалось записать голос. Проверьте доступ к микрофону.');
    }
  }

  if(!draftLoaded)return <main className={styles.shell}><p role="status">{error||t('Проверяем локальное хранилище…')}</p></main>;
  return <main className={styles.shell}>
    <header className={styles.header}>
      <nav aria-label={t('РАБОЧЕЕ ПРОСТРАНСТВО')}>
        <Link href="/">{language === 'ar' ? '→' : '←'} {t('Главная')}</Link>
        <Link href="/workspace">{t('Клинические случаи')}</Link>
      </nav>
      <span className={styles.badge}>{t('ИИ-помощник')}</span>
      <h1>{t('Спросить специалиста')}</h1>
      <p>{t('Выберите клинический профиль и задайте вопрос. Можно уточнить ответ в том же диалоге.')}</p>
      <p style={{fontSize:14}}>{t('Можно просто пообщаться или передать вопрос и подтверждённые сведения в клинический случай.')}</p>
    </header>

    <section className={styles.chat} aria-label={t('Диалог со специалистом')}>
      <div className={styles.settings}>
        <label>{t('Профиль специалиста')}
          <select value={specialty} disabled={busy} onChange={event => {
            setSpecialty(event.target.value as SpecialistId);
            setClip(undefined);
            setEditedCopy(undefined);
            setError('');
          }}>
            {SPECIALIST_PROFILES.map(item => <option key={item.id} value={item.id}>{copilotText(language,item.label)}</option>)}
          </select>
        </label>
        <LanguageSwitcher disabled={busy}/>
        <label>{t('Язык ответа')}
          <select value={answerLanguage ?? language} disabled={busy} onChange={event => setAnswerLanguage(parseLocale(event.target.value))}>
            {LOCALES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <label>{t('Модель ответа')}
          <select aria-label={t('Модель ответа')} value={training?'haiku':model===MODELS.opus?MODELS.opus:'auto'} disabled={busy||training} onChange={event=>setModel(event.target.value as ConsultModel)}>
            {training?<option value="haiku">{t('Учебная версия · Haiku 5.5')}</option>:<><option value="auto">{t('Стандартный · Sonnet 5.5')}</option><option value={MODELS.opus}>{t('Расширенный · Opus 5.5')}</option></>}
          </select>
        </label>
        <p role="note">{t('Оценка стоимости (не квитанция): $')}{consultationEstimate(training?MODELS.haiku:model===MODELS.opus?MODELS.opus:MODELS.sonnet,original.length,academic,depth).toFixed(4)} · {t('Включая оценку поиска источников; цена зависит от контекста и ответа.')}</p>
        <label>{t('Формат ответа')}
          <select value={depth} disabled={busy} onChange={event => setDepth(event.target.value as ConsultDepth)}>
            <option value="brief">{t('Кратко')}</option>
            <option value="detailed">{t('Развёрнуто')}</option>
          </select>
        </label>
        <label className={styles.search}>
          <input type="checkbox" checked={academic} disabled={busy} onChange={event => setAcademic(event.target.checked)} />
          {t('Академический поиск')}
        </label>
        <button type="button" disabled={busy || !dialogue.turns.length && !question && !clip && !attachedPhotos.length} onClick={() => {
          setDialogues(current => ({ ...current, [specialty]: EMPTY_DIALOGUE }));
          setDrafts(current => ({ ...current, [specialty]: '' }));
          setClip(undefined);
          setPhotos(current => ({ ...current, [specialty]: [] }));
          setEditedCopy(undefined);
          setCasePromptDismissed(current=>({...current,[specialty]:false}));
          setPreparedDocuments(current=>({...current,[specialty]:false}));
          setError('');
          promptInput.current?.focus();
        }}>{t('Новый диалог')}</button>
      </div>

      {Boolean(dialogue.turns.length || pending) && <div className={styles.conversation} ref={conversation}>
        {dialogue.turns.map((turn, index) => <div className={styles.turn} key={index}>
          <article className={styles.question}><strong>{t('Ваш вопрос')}</strong><p>{turn.question}</p></article>
          <article className={styles.answer}>
            <strong>{copilotText(language,profile.label)} · {t('ИИ-помощник')}</strong>
            <ReplyContent reply={turn} />
            {turn.verification ? <section className={styles.verification} aria-label={t('Проверка другой моделью')}>
              <strong>{t('Проверка другой моделью')}</strong>
              <ReplyContent reply={turn.verification} />
            </section> : action?.kind === 'verify' && action.index === index && working ? <section className={styles.verification} aria-busy="true">
              <strong>{t('Проверка другой моделью')}</strong>
              {preview ? <AnswerMarkdown text={preview} streaming /> : <p role="status">{t(stageText)}</p>}
            </section> : <button type="button" className={styles.verifyButton} disabled={busy}
              onClick={() => void execute({ kind: 'verify', index })}>
              {t('Углубить разбор')} · {training?'Haiku 5.5':'Opus 5.5'}
              {!training&&<small style={{display:'block'}}>{t('Оценка расхода OpenRouter, не квитанция')}: ≈ ${deepeningEstimate(turn.transcript.length+turn.text.length,academic).toFixed(3)}</small>}
            </button>}
          </article>
        </div>)}
        {pending && <div className={styles.turn}>
          <article className={styles.question}><strong>{t('Ваш вопрос')}</strong><p>{pending}</p></article>
          <article className={styles.answer} aria-busy="true">
            <strong>{copilotText(language,profile.label)} · {t('ИИ-помощник')}</strong>
            {preview ? <AnswerMarkdown text={preview} streaming /> : <p role="status">{t(stageText)}</p>}
          </article>
        </div>}
      </div>}

      {offerCase&&<section aria-label={t('Выбор дальнейшей работы')} role="status" style={{border:'1px solid #b8cdbb',borderRadius:10,padding:14,marginBottom:10,background:'#f6fbf5'}}>
        <strong>{t('Вопрос стал объёмным. Продолжим разговор или оформим клинический случай?')}</strong>
        <p style={{fontSize:13,margin:'6px 0'}}>{t('В диалоге можно уточнять отдельные вопросы. В клиническом случае удобнее собрать документы, результаты и подготовить полноценный разбор.')}</p>
        <div className={styles.actions}>
          <button type="button" disabled={busy} onClick={()=>setCasePromptDismissed(current=>({...current,[specialty]:true}))}>
            {t('Продолжить диалог')}
          </button>
          <button type="button" disabled={busy} onClick={()=>void chooseCaseDestination()}>
            {t('Передать в клинический случай')}
          </button>
        </div>
      </section>}
      <section className={styles.composer} aria-label={t('Материалы и переход в случай')} style={{borderTop:'1px solid #d8e3d8',paddingBlock:12}}>
        <div className={styles.actions}>
          <input ref={documentInput} hidden type="file" accept=".pdf,.docx,.xlsx,.txt,.md,.csv,.jpg,.jpeg,.png" onChange={e=>{void prepareLocalDocument(e.target.files?.[0]);e.target.value='';}}/>
          <button type="button" disabled={busy||attachmentBusy} onClick={()=>setShowAttachmentMenu(value=>!value)}>
            {attachmentBusy?t('Читаем документ…'):t('Добавить файл')}
          </button>
          <button type="button" disabled={busy||(!question.trim()&&!dialogue.turns.length)}
            onClick={()=>void chooseCaseDestination()}>{t('Передать в клинический случай')}</button>
        </div>
        {showAttachmentMenu&&<div className={styles.actions}>
          <button type="button" disabled={attachmentBusy} onClick={()=>documentInput.current?.click()}>{t('Добавить файлы с компьютера')}</button>
          <PhoneImport key={specialty} purpose="consult" sessionId={specialty} locale={language} disabled={busy||attachmentBusy} buttonLabel="Со смартфона · QR" onFile={prepareLocalDocument} onFileError={photoError}/>
        </div>}
        {attachments.filter(a=>a.specialty===specialty).map(a=><div key={a.id} className={styles.outgoing}>
          <strong>{a.name}</strong><p>{t(a.status.split(' / ')[1]??a.status)}</p>
          {a.file&&<label><input type="checkbox" checked={a.selected} disabled={busy} onChange={e=>setAttachments(old=>old.map(v=>v.id===a.id?{...v,selected:e.target.checked}:v))}/>{t(a.file.text||a.file.image?'Будет использован в разборе':'Выбрано для переноса в случай')}</label>}
          <button type="button" disabled={busy} onClick={()=>setAttachments(old=>old.filter(v=>v.id!==a.id))}>{t('Удалить')}</button>
        </div>)}
        {destinationCases&&<div className={styles.actions}>
          <button type="button" disabled={busy} onClick={()=>continueInClinicalCase()}>{t('Создать новый случай')}</button>
          {destinationCases.length>0&&<label>{t('Добавить в открытый случай')} <select disabled={busy} defaultValue="" onChange={event=>{if(event.target.value)continueInClinicalCase(event.target.value);}}>
            <option value="">{t('Выберите случай')}</option>
            {destinationCases.map(item=><option key={item.id} value={item.id}>{caseTitle(item,item.id.slice(0,8))}{item.id===sourceCaseId?' · '+t('Исходный случай'):''}</option>)}
          </select></label>}
          <button type="button" onClick={()=>setDestinationCases(null)}>{t('Отмена')}</button>
        </div>}

      </section>
      <form className={styles.composer} onSubmit={ask}>
        {attachedPhotos.length > 0 && <div className={styles.actions}>
          {attachedPhotos.map((image, index) => <div key={index}>
            <img src={image} alt={`${t('Фото')} ${index + 1}`} width={120} style={{objectFit:'contain',maxHeight:120}}/>
            <button type="button" disabled={busy} onClick={() => {setAttachments(old=>old.filter(a=>a.file?.image!==image));setPhotos(current => ({
              ...current, [specialty]: (current[specialty] ?? []).filter((_, position) => position !== index),
            }));}}>{t('Убрать фото')} {index + 1}</button>
          </div>)}
        </div>}
        <label>{t('Ваш вопрос')}
          <textarea ref={promptInput} rows={4} dir="auto" value={question} maxLength={QUESTION_LIMIT} required
            disabled={busy} placeholder={t('Напишите вопрос специалисту…')} onChange={event => {
              const value = event.target.value;
              setDrafts(current => ({ ...current, [specialty]: value }));
            }} />
        </label>
        {original && <div className={styles.outgoing}>
          {(automatic.removed > 0 || edited !== undefined) && <p dir="auto">
            <strong>{t('Текст для отправки')}</strong>{' '}
            {outgoingQuestion}
          </p>}
          <details>
            <summary>{t('Проверить и отредактировать отправляемый текст')}</summary>
            <label>{t('Вопрос и предыдущие сообщения')}
              <textarea rows={5} dir="auto" value={edited ?? automatic.text} maxLength={TRANSCRIPT_LIMIT} disabled={busy}
                onChange={event => setEditedCopy({ original, text: event.target.value })} />
            </label>
            {edited !== undefined && <button type="button" disabled={busy} onClick={() => setEditedCopy(undefined)}>
              {t('Вернуть автоматически очищенный текст')}
            </button>}
          </details>
        </div>}
        <p className={styles.hint}>{t('Чат автоматически скрывает распознанные персональные данные. Кнопка «Задать вопрос» отправляет очищенный текст модели.')}</p>
        {academic && <p className={styles.hint}>{t('При академическом поиске в Europe PMC отправляется короткая тема, выделенная из текста.')}</p>}
        {configured === false && <p role="status">{t('Для ответа подключите модель в настройках локального сервера.')}</p>}
        {error && <p role="alert">{t(error)}</p>}
        <div className={styles.actions}>
          <button className={styles.primary} disabled={busy || !outgoingQuestion || configured === false}>
            {t(action?.kind === 'ask' && working ? 'Готовим ответ…' : 'Задать вопрос')}
          </button>
          <LocalWhisperInput key={specialty} disabled={busy} onBusy={setLocalVoiceBusy} onBeforeStart={()=>{localSpeechTarget.current={specialty,original:question,cursor:promptInput.current?.selectionStart??question.length};}} onText={text=>{const target=localSpeechTarget.current;setDrafts(current=>({...current,[target.specialty]:insertLocalDictation(current[target.specialty]??'',text,target.original,target.cursor).slice(0,QUESTION_LIMIT)}));}}/>
          {working && <button type="button" onClick={() => controller.current?.abort()}>{t('Остановить ответ')}</button>}
        </div>
      </form>
    </section>
  </main>;
}
