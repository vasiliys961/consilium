'use client';
import {caseDialogueCopy} from '@/lib/case-dialogue-ux-copy';
import {appendDecisionProposal,materialCoverage,visibleMaterialState} from '@/lib/case-material-coverage';
import {caseComposerReady,selectedDiscussionFocus} from '@/lib/case-dialogue-ui';
import {CaseStudyComparison} from './case-study-comparison';
import {CaseUsage} from './case-usage';
import {CaseDecisionNote} from './case-decision-note';
import {ProtocolExtensionLink} from './protocol-extension-link';
import {caseBatchText} from '@/lib/case-batch-copy';
import {expandCaseBatch} from '@/lib/case-batch-intake';
import {MaterialSourceView} from './material-source-view';
import {caseTurnPlan,caseDiscussionInput,retainedCaseReadings,retainedCaseReferences} from '@/lib/case-turn';
import {latestCaseSummary,pendingCaseMaterials,caseAnalysisModel,hasCaseAnalysisInput,observationSnapshot,pendingObservations,saveCaseFollowup} from '@/lib/case-followup';
import {caseSourceLinks} from '@/lib/case-source-links';
import {CaseSavedModuleResults} from './case-saved-module-results';
import {setCaseTrashed} from '@/lib/casebook';
import {caseModuleWindowHref,onCaseModuleSaved} from '@/lib/case-module-window';
import {preserveStableWorkspace,workspaceSaveError,workspaceNeedsSave,workspaceLoadStillCurrent,workspaceEditorDraft} from '@/lib/workspace-navigation';
import {retrieveLibraryEvidence} from '@/lib/library-retrieval';
import{materialKey,materialRoute,moduleHref}from'@/lib/material-routing';
import {saveCaseToolNote} from '@/lib/case-tool-note';
import {geneticFilesInCase} from '@/lib/genetics-case-handoff';
import {clinicalSourcesForStage,makeGuidelineTopicHandoff,GUIDELINE_HANDOFF_KEY} from '@/lib/clinical-source-review';
import {CaseResultsSummary} from './case-results-summary';
import {PhysicianTaskAssistant} from './physician-task-assistant';
import {physicianTaskHref} from '@/lib/physician-task-router';
import {consumeSpecialistCaseDraft} from '@/lib/copilot-case-handoff';
import {PortableCaseExport,PortableCaseImport} from './portable-case-file';
import {newCaseReferences} from '@/lib/case-reference';
import {caseSourceTopic,caseLibraryQuery} from '@/lib/case-source-context';
import {LibrarySuggestions} from './library-suggestions';
import {attachCaseLibraryPages,caseLibraryContext} from '@/lib/casebook';
import {EcgAtlas, findEcgAtlasReference} from './ecg-atlas';
import {CaseFeed} from './case-feed';
import Link from 'next/link';
import {registerVaultFlush} from '@/lib/local-vault';
import {useCaseStorageAvailable} from './local-vault';
import privacyStyles from './privacy.module.css';
import {useRouter} from 'next/navigation';
import {PhysicianHelp,FirstCaseIntro} from "@/app/components/physician-help";
import {GeneticExtraction} from './genetic-extraction';
import {requestAnalysis,type AnalysisProgressEvent} from '@/lib/analysis-stream';
import {commitClinicalAnalysis,stagePhysicianQuestion,preservePendingQuestion} from '@/lib/case-result-commit';
import {ProductGuide} from './product-guide';
import { CASE_SECTIONS, type CaseSection } from "@/lib/physician-guide";
import { runOptionsKey, duplicateCompletedRun, repeatedRunWarning } from '@/lib/repeat-analysis';
import helpStyles from "./physician-help.module.css";
import {downloadDocx} from '@/lib/download-docx';
import { LanguageSwitcher } from './language-switcher';
import {ProtocolLanguageOffer} from './protocol-language-offer';
import {protocolLanguageHref} from '@/lib/protocol-language-flow';
import { WORKSPACE_LANGUAGES, type WorkspaceLanguage } from "@/lib/workspace-i18n";
import { useWorkspaceLanguage } from "@/app/components/workspace-language";
import { LOCALES, type Locale, parseLocale } from "@/lib/locale";
import {CaseFilePicker,CaseMaterialIntake} from './case-material-intake';
import {CaseVoiceInput} from './case-voice-input';
import {CaseMedicationPanel} from './case-medication-panel';
import {planAdaptiveCouncil,councilSpecialtyLabel,type CouncilSpecialty} from '@/lib/adaptive-council';
import {profileModality} from '@/packages/medical-images/profiles';

import type {MedicationContext} from '@/lib/drug-interaction-rules';
import {medicationCopy} from '@/lib/medication-copy';
import { useEffect, useRef, useState } from 'react';
import { openNewCase, caseTitle, caseAnalysisInput, decisionDraftFrom, newDynamicsFiles, caseContext, caseSignature, readCases, persistCase, persistCaseAutosave, exportCase, finishClinicalCase, reviseCaseEvent, decisionDocument, type AnalysisKind, type Analysis, type ClinicalCase, type Event } from '@/lib/casebook';
import { prepareFile } from '@/lib/case-intake';
import type { CaseTask } from '@/lib/case-plan';
import type { CaseResult, CaseFile } from '@/lib/conductor';
import styles from '@/app/workspace.module.css';
const EMPTY_EVENT_DRAFTS = {note:'',decision:''};
const modules = [
 ['Поиск источников и коллекция ссылок','PubMed · Europe PMC · arXiv · DOAJ','Поиск публикаций, сохранение ссылок и добавление источников в случай без модельного запроса.','/link-collection'],
 ['Медицинские калькуляторы','Формулы и клинические шкалы','Локальный расчёт с единицами, источником и сохранением результата в случай.','/calculators'],
 ['Личная библиотека','Книги и руководства','Хранение книг в браузере, смысловой поиск и предложения страниц к врачебному вопросу.','/library'],
 ['ЭКГ','Цифровые записи и изображения','Разбор цифровой ЭКГ и фотографий с сохранением заключения в случае.','/ecg'],
 ['Opus Radiology','DICOM, КТ, МРТ и рентгенография','Подключён исходный локальный модуль с просмотром серий, MPR и доступными детекторами. Описание можно сохранить в случае.','/radiology'],
 ['Медицинские изображения','Гистология, дерматоскопия, раны и маммография','Выберите профиль изображения. Приложение использует профильный разбор, проверяет качество и отмечает неполные данные.','/images'],
 ['УЗИ','Медицинские изображения','Выберите профиль изображения. Приложение использует профильный разбор, проверяет качество и отмечает неполные данные.','/ultrasound'],
 ['УЗИ с аппарата · SonOpus','Видеовход УЗИ','Выберите окно приложения аппарата или доступный видеовход. В разбор попадут только кадры, которые вы добавите.','/sonopus'],
 ['Генетика','VCF, VCF.GZ и генотипы','Разбор значения вариантов, наследственных рисков, беременности, спорта и лекарств с продолжением обсуждения и сохранением в случай.','/genetics'],
 ['Протокол осмотра','Приём и заключения исследований','Готовые шаблоны Doctor Opus и модуля протоколов: редактирование, сохранение в случай и настоящий DOCX.','/protocol'],
 ['Клинические рекомендации','Руководства и клинические источники','Раздел материнского Opus: быстрый стандартный поиск, глубокий разбор и актуальные источники онлайн.','/guidelines'],
 ['Документы и лаборатория','PDF, DOCX, XLSX, CSV и текст','Извлечённые документы и значения передаются в общий разбор вместе с вопросом врача.','/workbench'],
 ['Проверка лекарств и опасных сочетаний','Взаимодействия и ограничения терапии','Самостоятельный модуль: введите список препаратов и предполагаемое назначение. Случай создавать не требуется.','/drug-checker'],
 ['Инструкции к лекарствам','FDA · DailyMed','','/drug-labels'],
 ['Сканер документов','Фото страниц → многостраничный PDF','Сборка страниц на телефоне, локальный OCR на компьютере и проверка персональных данных перед разбором.','/scanner'],
 ['Медицинский перевод','Голосовой перевод в реальном времени','Расшифровка, перевод и сверка чисел, доз и отрицаний.','/translator'],
];
function formatDate(value: string, language="ru") { return new Date(value).toLocaleString(language==='en'?'en-GB':language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
function download(content: string, name: string, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function stageLabel(stage:string){
    const labels:Record<string,string>={speech:'Распознавание речи',genetics:'Генетический разбор',imaging:'Чтение исследований',readings:'Чтение исследований',evidence:'Подбор источников',sources:'Подбор источников',synthesis:'Подготовка заключения',consilium:'Консилиум'};
    return labels[stage]??'Обработка материалов';
}
function requestsCareProtocol(question:string) {
    return /(?:напиш|состав|сформир|подготов|оформ|созда)[^.!?]{0,60}протокол[^.!?]{0,100}(?:лечени|обследован)|(?:write|prepare|draft|create)[^.!?]{0,80}(?:treatment|workup|assessment)[^.!?]{0,40}protocol/i.test(question);
}

import {useCaseSessionGuard} from './case-session-guard';
import {clearCaseTransfers} from '@/lib/case-session';
export default function ClinicalWorkspace({home=false}:{home?:boolean}) {
    const router=useRouter();
    const [libraryOptions,setLibraryOptions]=useState({enabled:true,automatic:true,documentId:''});
    const [libraryPickerOpen,setLibraryPickerOpen]=useState(false);
    const [selectedLibrary,setSelectedLibrary]=useState<{caseId?:string;question:string;files:CaseFile[]}>({question:'',files:[]});
    const storageAvailable=useCaseStorageAvailable();
    const { t, language, setLanguage } = useWorkspaceLanguage();
    const c=(key:Parameters<typeof caseDialogueCopy>[1])=>caseDialogueCopy(language,key);
    const date=(value:string)=>formatDate(value,language);
    const [answerOverride,setAnswerLocale] = useState<Locale>();
    const answerLocale:Locale=answerOverride??language;

    const [showTrash,setShowTrash]=useState(false);
    const [editingEvent,setEditingEvent]=useState<string>();
    const [saving,setSaving]=useState(false);
    const [workspaceLoaded,setWorkspaceLoaded]=useState(false);
    const [cases, setCases] = useState<ClinicalCase[]>([]);
    const [current, setCurrent] = useState<ClinicalCase | null>(null);
    const [currentTurn,setCurrentTurn]=useState<{record:ClinicalCase;plan:Awaited<ReturnType<typeof caseTurnPlan>>}>();
    const currentTurnPlan=currentTurn?.record===current?currentTurn.plan:undefined;
    const [nextTurn,setNextTurn]=useState<'analysis'|'materials'|'discussion'>('analysis');
    useEffect(()=>{let active=true;if(current)void caseTurnPlan(current).then(plan=>{if(active){setNextTurn(plan.mode);setCurrentTurn({record:current,plan});}}).catch(()=>{if(active)setNextTurn('materials');});else setNextTurn('analysis');return()=>{active=false;};},[current]);
    useCaseSessionGuard(current?.id,true);
    const [section, setSection] = useState('cases');
    const [helpOpen,setHelpOpen]=useState(false);
    const [tab, setTab] = useState<CaseSection>('context');
    const [search, setSearch] = useState('');
    const [notice, setNotice] = useState('');
    const [protocolOffer,setProtocolOffer]=useState<{caseId:string;analysisId:string}|null>(null);
    const [busy, setBusy] = useState(false);
    const [progress,setProgress]=useState<AnalysisProgressEvent[]>([]);const [fragments,setFragments]=useState<Record<string,{stage:string;text:string}>>({});
    const [atlasReference,setAtlasReference]=useState<Awaited<ReturnType<typeof findEcgAtlasReference>>>();
    const [atlasMessage,setAtlasMessage]=useState('');
    const [runStage,setRunStage]=useState('');
    const [runCase,setRunCase]=useState('');
    const mainView=tab!=='followup' && tab!=='decision';
    const [caseQuestion, setCaseQuestion] = useState('');
    const analysisRequest = useRef<AbortController>();
    const [uploading, setUploading] = useState(false);
    const [configured, setConfigured] = useState<boolean | null>(null);
    const [training,setTraining]=useState(false);
    const [trainingLocked,setTrainingLocked]=useState(false);
    const [clinicalModel,setClinicalModel]=useState<'sonnet'|'opus'>('sonnet');
    useEffect(()=>{const locked=/(?:^|;\s*)consilium-training=1(?:;|$)/.test(document.cookie);setTrainingLocked(locked);setTraining(locked);},[]);
    useEffect(()=>{if(!current)return;const selected=caseAnalysisModel(current,trainingLocked);setTraining(selected==='haiku');if(selected!=='haiku')setClinicalModel(selected);},[current?.id,current?.analysisModel,trainingLocked]);
    const councilSpecialty='auto' as CouncilSpecialty;
    const councilFallback=false;
    useEffect(()=>{
      setLibraryPickerOpen(false);setGoal('question');setSelectedLibrary({question:'',files:[]});
      setLibraryOptions({enabled:true,automatic:true,documentId:''});
      setAtlasReference(undefined);setAtlasMessage('');setProtocolOffer(null);
      setProgress([]);setFragments({});
    },[current?.id]);
    const councilContext=[caseQuestion,current?.question,current?.context,
      ...(current?.events.slice(-5).map(item=>item.text)??[])].filter(Boolean).join('\n').slice(0,9000);
    const councilModalities=[
      ...(current?.files.map(file=>{
        const profile=file.imageProfile&&file.imageProfile!=='auto'?file.imageProfile:current.imageProfile;
        if(profile&&profile!=='auto'&&file.image)return profileModality(profile);
        const route=materialRoute(file);
        return route==='ecg'||route==='radiology'?route:'unknown';
      })??[]),
      ...(current?.analyses.flatMap(item=>item.result.ledger.filter(row=>row.status==='read').map(row=>row.modality))??[]),
      ...(current?.moduleReports?.length?['radiology']:[]),
    ].slice(0,100);
    const councilPlan=planAdaptiveCouncil(councilContext,councilModalities,councilSpecialty);
    // A past provider receipt is a grounded cost reference; never present it as
    // the guaranteed price of the NEXT council on a changed patient context.
    const priorCouncilCalls=current?.analyses.map(item=>item.result.cost.calls?.filter(call=>call.stage==='consilium'))
      .find(calls=>calls?.length);
    const priorCouncilUsd=priorCouncilCalls?.length?
      priorCouncilCalls.reduce((sum,call)=>sum+call.usd,0):null;
    const priorCouncilBilled=Boolean(priorCouncilCalls?.length&&priorCouncilCalls.every(call=>call.billingSource==='openrouter'));
    const imageSecondOpinion=false;
    const [eventDrafts, setEventDrafts] = useState(EMPTY_EVENT_DRAFTS);
    const [dirty, setDirty] = useState(false);
    const externalSearch=true;
    const [goal,setGoal]=useState<'question'|'clinical'|'workup'|'management'>('question');
    const task:CaseTask|'auto'=goal==='workup'?'clinical':goal==='question'?'auto':goal;
    const goalQuestion=goal==='clinical'?c('diagnosisPrompt'):goal==='workup'?c('workupPrompt'):goal==='management'?c('managementPrompt'):'';
    const caseNav = useRef<HTMLElement>(null);
    const eventKind = tab === 'followup' ? 'note' : 'decision';
    const eventText = eventDrafts[eventKind];
    const editingCurrent=Boolean(editingEvent&&current?.events.some(event=>event.id===editingEvent&&event.kind===eventKind));
    const unsaved = current?.status==='active' && (dirty || Boolean(eventDrafts.note.trim() || eventDrafts.decision.trim() || caseQuestion.trim()));

    function goToTab(next: CaseSection) {
        setTab(next);
        requestAnimationFrame(() => {
            caseNav.current?.scrollIntoView({block:'start',behavior:'instant'});
            caseNav.current?.querySelector<HTMLButtonElement>(`[data-case-section="${next}"]`)?.focus({preventScroll:true});
        });
    }
    function goToSection(next: 'cases' | 'modules') {
        setSection(next);
        if (next !== section) window.scrollTo({top:0,behavior:'instant'});
    }
    useEffect(() => {
        let active = true;
        const requestedPath=window.location.pathname+window.location.search;
        const query=new URLSearchParams(window.location.search);
        if(storageAvailable){setWorkspaceLoaded(false);void readCases(true).then(async saved => {
            if (!active||!workspaceLoadStillCurrent(requestedPath,window.location.pathname+window.location.search)) return;
            setCases(saved);
            if (!home) {
                if (query.get('new') === '1') {
                    const value = await openNewCase(saved);
                    if (active&&workspaceLoadStillCurrent(requestedPath,window.location.pathname+window.location.search)) {
                      setCurrent(value);window.history.replaceState(window.history.state,'',`/workspace?case=${encodeURIComponent(value.id)}`);
                      const transfer=consumeSpecialistCaseDraft(value.id);
                      if(transfer){setCaseQuestion(transfer.question);setTab('analysis');}
                    }
                }
                else if (query.get('case')) {
                    const value=saved.find(item=>!item.deletedAt&&item.id===query.get('case'))??null;
                    if(!value)window.history.replaceState(window.history.state,'','/workspace');
                    setCurrent(value);
                    if(value?.workspaceDraft){
                      setCaseQuestion(value.workspaceDraft.question);
                      setEventDrafts({note:value.workspaceDraft.note,decision:value.workspaceDraft.decision});
                      if(CASE_SECTIONS.some(s=>s.id===value.workspaceDraft?.tab))setTab(value.workspaceDraft.tab as CaseSection);
                    }
                    const transfer=value?consumeSpecialistCaseDraft(value.id):null;
                    if(transfer){
                      // Keep any existing unsent physician draft; never replace it.
                      setCaseQuestion(previous=>[previous,transfer.question].filter(Boolean).join('\n\n').slice(0,6500));
                      setTab('analysis');
                    }
                }
            }
        }).catch(() => { if (active) setNotice('Не удалось открыть локальное хранилище. Экспортируйте случай перед закрытием.'); }).finally(()=>{if(active)setWorkspaceLoaded(true);});}
        fetch('/api/status').then(r => r.json()).then(v => { if (active) setConfigured(v.configured); }).catch(() => { if (active) setConfigured(false); });
        return () => { active = false; };
    }, [home,storageAvailable]);
    useEffect(()=>{
      const navigate=()=>{void (async()=>{
       if(analysisRequest.current){window.history.replaceState(window.history.state,'',latestDraft.current?'/workspace?case='+encodeURIComponent(latestDraft.current.id):'/workspace');setNotice('Stop the current analysis before changing cases / Остановите текущий разбор перед сменой случая');return;}
       await flushDraft();const values=await readCases(true);const id=new URLSearchParams(location.search).get('case');
       const target=values.find(c=>c.id===id&&!c.deletedAt)??null;const draft=workspaceEditorDraft(target);
       setCases(values);setCurrent(target);setCaseQuestion(draft.question);setEventDrafts({note:draft.note,decision:draft.decision});setTab(CASE_SECTIONS.some(v=>v.id===draft.tab)?draft.tab as CaseSection:'context');setDirty(false);
      })().catch(()=>setNotice('Could not restore case / Не удалось восстановить случай'));};
      window.addEventListener('popstate',navigate);return()=>window.removeEventListener('popstate',navigate);
    },[]);
    useEffect(() => () => analysisRequest.current?.abort(), []);
    useEffect(() => {
        if (!unsaved)
            return;
        const guard = (event: BeforeUnloadEvent) => { if(workspaceNeedsSave(latestDraft.current,flushed.current)){event.preventDefault(); event.returnValue = '';} };
        window.addEventListener('beforeunload', guard);
        return () => window.removeEventListener('beforeunload', guard);
    }, [unsaved]);
    const draftSnapshot=current?{...current,workspaceDraft:{question:caseQuestion,note:eventDrafts.note,decision:eventDrafts.decision,tab}}:null;
    const latestDraft=useRef(draftSnapshot);latestDraft.current=draftSnapshot;
    const flushed=useRef<string>('');
    const flushDraft=async()=>{
      await preserveStableWorkspace(()=>latestDraft.current);
      const value=latestDraft.current;
      if(value)flushed.current=JSON.stringify([value.id,value.updated,value.workspaceDraft]);
    };
    useEffect(()=>registerVaultFlush(flushDraft),[]);
    useEffect(()=>()=>{void flushDraft().catch(()=>{});},[]);
    useEffect(()=>{if(!current||busy||uploading)return;const record=draftSnapshot!,signature=JSON.stringify([record.id,record.updated,record.workspaceDraft]);if(flushed.current===signature)return;
      const timer=setTimeout(()=>{void persistCaseAutosave(record).then(async applied=>{
        if(!applied)return; // A newer analysis/attachment already superseded this snapshot.
        if(latestDraft.current?.id!==record.id||JSON.stringify([latestDraft.current.id,latestDraft.current.updated,latestDraft.current.workspaceDraft])!==signature)return;
        const saved=await readCases(true);
        if(latestDraft.current?.id!==record.id||JSON.stringify([latestDraft.current.id,latestDraft.current.updated,latestDraft.current.workspaceDraft])!==signature)return;
        flushed.current=signature;setCases(saved);setDirty(false);
      }).catch(()=>setNotice('Автосохранение не удалось. Сохраните или экспортируйте случай перед переходом.'));},250);
      return()=>clearTimeout(timer);
    },[current,caseQuestion,eventDrafts,tab,busy,uploading]);
    useEffect(()=>{const refresh=()=>{const id=latestDraft.current?.id;if(id)void readCases(true).then(values=>{const fresh=values.find(x=>x.id===id);if(fresh && latestDraft.current?.id===id && !analysisRequest.current && fresh.updated>latestDraft.current.updated){setCases(values);setCurrent(fresh);}});};const stopModuleUpdates=onCaseModuleSaved(refresh);window.addEventListener('concilium-case-updated',refresh);window.addEventListener('focus',refresh);return()=>{stopModuleUpdates();window.removeEventListener('focus',refresh);window.removeEventListener('concilium-case-updated',refresh);};},[]);
    const update = (patch: Partial<ClinicalCase>) => {
        if (current) {
            setCurrent(value => value && value.id === current.id ? { ...value, ...patch, updated: new Date().toISOString() } : value);
            setDirty(true);
        }
    };
    const create = async () => {
        if(home){router.push('/workspace?new=1');return;}
        if(busy||uploading||saving)return;
        setSaving(true);
        try{
        await flushDraft();
        const value=await openNewCase(cases);setCurrent(value);window.history.replaceState(window.history.state,'',`/workspace?case=${encodeURIComponent(value.id)}`);
        setTab('context');setProtocolOffer(null);
        setSection('cases');
        setNotice('');
        setDirty(false);
        setEventDrafts(EMPTY_EVENT_DRAFTS);setEditingEvent(undefined);
        setCaseQuestion('');
        setCases(await readCases(true));
        window.scrollTo({top:0,behavior:'instant'});
        }catch{setNotice('Не удалось сохранить изменения. Останьтесь в случае и повторите сохранение.');}
        finally{setSaving(false);}
    };
    async function save(value = current) {
        if (!value)
            return false;
        if(value.status==='closed')return true;
        try {
            await persistCase(value.id===current?.id?{...value,workspaceDraft:latestDraft.current?.workspaceDraft}:value);
            setCases(await readCases(true));
            setDirty(false);
            setNotice('Случай сохранён в этом браузере.');return true;
        }
        catch {
            setNotice('Сохранение не удалось. Экспортируйте случай — хранилище может быть заполнено.');return false;
        }
    }
    /** W3: the existing RU/Global Ambient is the ONLY recorder and STT owner.
     * Save pending case edits, then open its already-supported ambient=1 entry.
     * Never start microphone, STT, protocol LLM, or a new child service here.
     */
    async function navigateWithCase(href:string){if(busy||uploading||saving)return;try{await flushDraft();router.push(href);}catch{setNotice('Не удалось сохранить изменения. Останьтесь в случае и повторите сохранение.');}}
    function openExistingAmbientFromCase(){
        if(!current||current.status!=='active')return;
        void openMaterial(physicianTaskHref('ambient',current.id,language));
    }
    function openGuidelinesForCase(){
        if(!current||busy||uploading||saving)return;
        const analysis=current.analyses.find(item=>item.result.clinicalDraft==='generated');
        const handoff=analysis
            ?makeGuidelineTopicHandoff(current,analysis,clinicalSourcesForStage(current.analyses,current.analyses.indexOf(analysis)))
            :{version:1,caseId:current.id,topic:'',sources:[],preparedAt:new Date().toISOString()};
        const topic=caseSourceTopic(current,caseQuestion.trim()||handoff.topic);
        void openMaterial(moduleHref('guidelines',current.id)+'&lookup=1',JSON.stringify({...handoff,topic}));
    }
    async function pinLibraryPages(){
        if(!current||busy||uploading||saving||current.status==='closed')return;
        const id=current.id;
        const files=selectedLibrary.caseId===id?selectedLibrary.files:[];
        setSaving(true);
        try{
          await flushDraft();
          const selected=await Promise.all(files.map(async file=>{
            const source=file.librarySource!;
            const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([source.documentId,source.chunkId,file.text,file.image])));
            const sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
            return {...file,sha256,name:source.title.slice(0,200)+' · с. '+source.page};
          }));
          const saved=await attachCaseLibraryPages(id,selected);
          setCurrent(value=>value?.id===saved.id?{...value,library:saved.library,updated:saved.updated}:value);
          setNotice('Выбранные страницы закреплены в случае.');
        }catch{setNotice('Не удалось закрепить страницы в случае.');}
        finally{setSaving(false);}
    }
    function materialModule(file:CaseFile,owner:ClinicalCase){
        const route=materialRoute(file);
        if(route==='radiology')return {id:'radiology',label:'Открыть в Opus Radiology'};
        if(route==='ecg')return {id:'ecg',label:'Открыть в модуле ЭКГ'};
        if(geneticFilesInCase(owner).some(item=>item.sha256===file.sha256))return {id:'genetics',label:'Открыть в генетике'};
        if(route==='ultrasound'&&(file.image||file.binary))return {id:'ultrasound',label:'Открыть в УЗИ'};
        if(file.image)return {id:'images',label:'Открыть в модуле «Изображения»'};
        if(route==='laboratory'||/\.(pdf|docx)$/i.test(file.name))return {id:'workbench',label:'Разобрать отдельно'};
        return null;
    }
    function renderMaterialRows(owner:ClinicalCase,files:readonly CaseFile[]){
        const coverage=currentTurnPlan&&owner.analyses[0]?new Map(materialCoverage(owner,owner.analyses[0],currentTurnPlan.versions).map(row=>[row.file,row.state])):undefined;
        return files.map(file=>{
            const tool=materialModule(file,owner);
            const target=(module:string)=>moduleHref(module,owner.id)+'&material='+encodeURIComponent(materialKey(file));
            return <div className={styles.fileRow} key={materialKey(file)}><MaterialSourceView file={file} disabled={busy}/>
                <div><label><input type="checkbox" checked={file.includeInAnalysis!==false} disabled={busy||owner.status==='closed'} onChange={e=>update({files:owner.files.map(f=>materialKey(f)===materialKey(file)?{...f,includeInAnalysis:e.target.checked}:f)})}/>{t('Будет использован в разборе')}</label><strong>{file.name}</strong><span className={styles.materialStatus}>{c(visibleMaterialState(file,coverage?.get(file),Boolean(currentTurnPlan?.files.includes(file)),owner.analyses.length>0))}</span>{currentTurnPlan?.files.includes(file)&&<span className={styles.materialStatus}>{c('nextRequest')}</span>}<small>{Math.round((file.bytes||0)/1024)} {t('КБ')}</small></div>
                {tool&&<button type="button" disabled={busy||uploading||saving} onClick={()=>void openMaterial(target(tool.id))}>{t(tool.label)}</button>}
                {tool?.id==='images'&&<button type="button" disabled={busy||uploading||saving} onClick={()=>void openMaterial(target('ultrasound'))}>{t('Открыть как УЗИ')}</button>}
                <button type="button" disabled={busy||uploading||saving||owner.status==='closed'}
                    onClick={()=>update({files:owner.files.filter(item=>item!==file)})} aria-label={`${t('Удалить')} ${file.name}`}>{t('Удалить')}</button>
            </div>;
        });
    }
    async function openMaterial(href:string,guidelineHandoff?:string) {
        if(busy||uploading||saving)return;
        const child=window.open('about:blank','_blank');
        if(!child){setNotice('Разрешите открытие отдельного окна для модуля.');return;}
        child.opener=null;
        try{
            await flushDraft();
            if(child.closed)return;
            if(guidelineHandoff){
                try{child.sessionStorage.setItem(GUIDELINE_HANDOFF_KEY,guidelineHandoff);}
                catch{/* The physician can enter a topic directly in the module. */}
            }
            child.location.replace(current?caseModuleWindowHref(href,current.id):href);
            return true;
        }catch{child.close();setNotice('Не удалось сохранить случай перед открытием модуля.');}
    }
    async function addFiles(list: FileList | null, reference = false) {
        if (!list || !current)return false;
        if(current.status==='closed'){setNotice('Верните случай в работу перед добавлением материалов.');return false;}
        setUploading(true);
        const added:CaseFile[] = [];
        const errors = [];
        const batch=await expandCaseBatch(Array.from(list));
        errors.push(...batch.issues.map(issue=>`${issue.name}: ${caseBatchText(language,issue.code)}`));
        for (const file of batch.files) {
            try {
                added.push(await prepareFile(file));
            }
            catch (e) {
                errors.push(e instanceof Error ? e.message : t("Ошибка чтения"));
            }
        }
        const caseId=current.id;setCurrent(value=>value?.id===caseId?{...value,[reference?'library':'files']:[...(reference?value.library??[]:value.files),...added].filter((f,i,a)=>a.findIndex(x=>x.sha256===f.sha256)===i),updated:new Date().toISOString()}:value);setDirty(true);
        setNotice(errors.join('\n') || `Добавлено материалов: ${added.length}`);
        setUploading(false);
        return added.length>0;
    }
    const canAnalyze = Boolean(current && !current.deletedAt && current.status==='active' && configured && workspaceLoaded && !saving && !busy && !uploading);
    async function analyze(snapshot = current, requestedTask = task, withCouncil = false, kind:AnalysisKind = 'analysis', explicitQuestion?:string, dynamics?:Analysis['dynamics'],forceFull=false) {
        if (!snapshot || !canAnalyze || analysisRequest.current)
            return;
        const originalSnapshot=snapshot;
        const pendingQuestion=(explicitQuestion??(snapshot===current?caseQuestion:'')).trim();
        const newObservation=snapshot===current&&kind!=='summary'?eventDrafts.note.trim():'';
        if(newObservation)snapshot={...snapshot,events:[...snapshot.events,{
            id:crypto.randomUUID(),at:new Date().toISOString(),kind:'note',text:newObservation
        }]};
        const continueFromFiles=kind!=='summary'&&!pendingQuestion&&!newObservation&&snapshot.files.length>0;
        const wantsProtocol=!dynamics&&!continueFromFiles&&requestsCareProtocol(pendingQuestion||snapshot.events.slice().reverse().find(event=>event.kind==='question')?.text||snapshot.question);
        if(wantsProtocol && requestedTask==='auto')requestedTask='management';
        if(pendingQuestion)snapshot=stagePhysicianQuestion(snapshot,pendingQuestion);
        const request = new AbortController();
        analysisRequest.current = request;
        setAtlasReference(undefined);setAtlasMessage('');setRunStage('Подготавливаем материалы…');
        setProtocolOffer(null);setBusy(true);setProgress([]);setFragments({});setRunCase(snapshot.id);
        setNotice('');
        try {
            const retainedReferences=retainedCaseReferences(snapshot);
            const manuallySelected=libraryOptions.enabled&&!libraryOptions.automatic&&selectedLibrary.caseId===snapshot.id?newCaseReferences(snapshot.library??[],selectedLibrary.files):[];
            const planSnapshot=manuallySelected.length?{...snapshot,library:[...(snapshot.library??[]),...manuallySelected]}:snapshot;
            const turn=await caseTurnPlan(planSnapshot,forceFull);
            const discussion=turn.mode==='discussion'&&!withCouncil&&kind!=='summary';
            const rawInput=caseAnalysisInput(snapshot,forceFull||imageSecondOpinion,true);
            const input=discussion||turn.mode==='materials'||turn.mode==='discussion'&&withCouncil&&kind!=='summary'?caseDiscussionInput(snapshot,turn.versions,{question:pendingQuestion,note:newObservation,focus:kind==='summary'?undefined:selectedDiscussionFocus(snapshot,snapshot.discussionFocus??[])}):{...rawInput,text:[rawInput.text,retainedCaseReadings(snapshot,turn.versions)].filter(Boolean).join('\n\n')};
            const sentFiles=rawInput.files.filter(file=>forceFull||turn.files.some(newFile=>newFile.name===file.name&&(newFile.sha256?newFile.sha256===file.sha256:true)));
            setRunStage(discussion?'Ответ по истории случая…':'Подготавливаем новые материалы…');
            const followUpInstruction=dynamics
                ? 'This is a longitudinal follow-up. Compare the new physician observations and available study results with previous findings. State what changed, what could affect the next decision, and what could not be assessed. Use the prior physician question if no new one was provided.'
                : continueFromFiles
                ? 'Review the available case materials in the context of the last physician question, if any. Identify what the materials add or change and what remains unresolved.'
                : pendingQuestion&&originalSnapshot.analyses.length&&kind!=='summary'
                ? 'The latest physician entry may include new facts, corrections and a question. Apply explicit corrections when reconciling earlier notes and model interpretations. If the entry adds facts without asking a new question, continue the last applicable physician question. Keep questions and hypotheses distinct from stated facts.'
                : '';
            const requestText=[input.text,followUpInstruction].filter(Boolean).join('\n\n');
            // Preserve all visible facts even when the doctor uses the original
            // case question instead of entering a separate follow-up question.
            await flushDraft();
            setTab('analysis');
            if(pendingQuestion&&kind!=='summary')setCaseQuestion(pendingQuestion);
            if(pendingQuestion){
                // Record the pending request in the editable draft. The staged
                // question event stays in memory until a complete response arrives.
                await preservePendingQuestion(originalSnapshot,pendingQuestion,eventDrafts.note,eventDrafts.decision);
            }
            const libraryQuestion=caseLibraryQuery(snapshot,pendingQuestion);
            const ecg = snapshot.files.find(file =>
                (file.image && (file.imageProfile === 'ecg' || snapshot.imageProfile === 'ecg' || /(?:ecg|ekg|экг)/i.test(file.name))) ||
                (/\.csv$/i.test(file.name) && /(?:^|[,;])\s*(?:aVR|V1)\s*(?:[,;]|$)/im.test(file.text?.slice(0,800) ?? '')));
            let atlas: Awaited<ReturnType<typeof findEcgAtlasReference>>;
            if (!discussion && turn.files.length>0 && ecg && libraryOptions.enabled && libraryOptions.automatic && libraryOptions.documentId) {
                setRunStage('Ищем иллюстрацию ЭКГ в выбранной книге…');
                try {
                    atlas = await findEcgAtlasReference(ecg, libraryOptions.documentId, request.signal);
                    setAtlasReference(atlas);
                } catch (error) {
                    request.signal.throwIfAborted();
                    setAtlasMessage(error instanceof Error ? error.message : 'Поиск иллюстраций недоступен.');
                }
            }
            if(!discussion)setRunStage('Подбираем источники…');
            const automaticEvidence=!discussion&&(forceFull||!snapshot.analyses.length||turn.files.length>0)&&libraryOptions.enabled&&libraryOptions.automatic?await retrieveLibraryEvidence(libraryQuestion,{focused:true,limit:3,documentId:libraryOptions.documentId||undefined,signal:request.signal}):null;
            const selectedSources=automaticEvidence?.files??manuallySelected;
            const libraryFiles=newCaseReferences([...(snapshot.library??[]),...retainedReferences],atlas?[atlas,...selectedSources.filter(file=>file.librarySource?.documentId!==atlas.librarySource.documentId||file.librarySource?.page!==atlas.librarySource.page)]:selectedSources);
            const requestOptionsKey=JSON.stringify([turn.mode,runOptionsKey({rereadImages:forceFull,analysisMode:training?'training':'clinical',clinicalModel,task:requestedTask,kind,consilium:withCouncil,councilSpecialty:withCouncil?councilSpecialty:'auto',councilFallback:withCouncil&&councilFallback,secondOpinion:imageSecondOpinion,externalSearch:discussion?false:externalSearch,answerLocale,sourceLocale:language,retrievedSources:libraryFiles})]);
            const latest=originalSnapshot.analyses[0];
            // Repeating the same completed question must warn before any paid
            // request, even when the UI stages a new question event for that run.
            const sameQuestion=Boolean(pendingQuestion && latest?.question===pendingQuestion && kind!=='summary');
            const comparableSignature=sameQuestion?caseSignature(originalSnapshot):caseSignature(snapshot);
            if(duplicateCompletedRun(latest,comparableSignature,requestOptionsKey)
                && !window.confirm(repeatedRunWarning(latest,language))){
              setNotice('Повторный запрос отменён. Предыдущее заключение сохранено.');
              return;
            }
            setRunStage(discussion?'Ответ по истории случая…':'Проверьте новые материалы перед отправкой…');
            const references=discussion?retainedReferences:[...turn.references,...newCaseReferences(turn.references,[...retainedReferences,...libraryFiles])];
            let approvedText='';
            const value = await requestAnalysis({ ...(discussion?{execution:'discussion' as const}:turn.mode==='materials'?{execution:'materials' as const}:{}),analysisMode:training?'training':'clinical',clinicalModel,imageProfile:snapshot.imageProfile,caseId: snapshot.id, text: requestText, files:discussion?[]:sentFiles, referenceFiles:references, drugLabels:discussion||snapshot.analyses.length&&!forceFull&&!turn.drugLabelsChanged?undefined:snapshot.drugLabels, externalSearch:discussion?false:externalSearch, locale: answerLocale, sourceLocale: language, consilium:withCouncil,councilSpecialty:withCouncil?councilSpecialty:'auto',councilFallback:withCouncil&&councilFallback,secondOpinion:discussion?false:imageSecondOpinion, ...(discussion?{task:'interpret' as const}:requestedTask !== 'auto' ? { task:requestedTask } : {}), retain: false },{discussionText:discussion&&'newTurnText'in input?input.newTurnText:undefined,onApprovedText:text=>{approvedText=text;},reviewNotices:libraryOptions.enabled&&libraryOptions.documentId&&![...(snapshot.library??[]),...libraryFiles].some(file=>file.librarySource?.documentId===libraryOptions.documentId)?['В выбранной книге не найден подходящий фрагмент. Книга не будет использована в этом разборе.']:[],signal:request.signal,onProgress:event=>{
                if(event.event==='stage.started'){
                    if(discussion){setRunStage('Ответ по истории случая…');return;}
                    setProgress(old=>[...old,event]);
                    setRunStage(stageLabel(String(event.stage??'')));
                }
            },onPreview:(text,id,stage)=>{
                if(text && id)setFragments(old=>({...old,[id]:{text,stage:stage??''}}));
            }});
            if (!value.draft || !value.gateway)
                throw new Error('Сервис вернул неполный результат.');
            const newestQuestion=snapshot.events.slice().reverse().find(event=>event.kind==='question')?.text||snapshot.question;
            const title=kind==='summary'?'Резюме разбора':newestQuestion||'Разбор материалов и клинических данных';
            const entry:Analysis={focusAnalysisIds:kind==='summary'?[]:snapshot.discussionFocus,approvedText,execution:discussion?'discussion':turn.mode,materialVersions:turn.versions,observationSnapshot:observationSnapshot(snapshot),id:crypto.randomUUID(),at:new Date().toISOString(),question:title,kind,dynamics,clinicalContext:snapshot.context,newFacts:pendingObservations(snapshot).map(event=>event.text).join('\n\n'),context:input.text,inputSignature:caseSignature(snapshot),requestOptionsKey,materialsKey:input.materialsKey,visualEvidence:input.visualEvidence(value.visualReadings),reusedSources:input.reusedSources,result:value};
            const {value:next,stored}=await commitClinicalAnalysis(snapshot,entry,{
                question:pendingQuestion&&kind!=='summary'?'':caseQuestion,
                note:newObservation?'':eventDrafts.note,decision:eventDrafts.decision,tab:'analysis',
            });
            setCurrent(next);
            requestAnimationFrame(()=>document.getElementById('analysis-'+entry.id)?.scrollIntoView({block:'start',behavior:'smooth'}));
            if(newObservation)setEventDrafts(old=>old.note.trim()===newObservation?{...old,note:''}:old);
            if(pendingQuestion&&kind!=='summary')setCaseQuestion(value=>value.trim()===pendingQuestion?'':value);
            if(stored)setCases(old=>[next,...old.filter(item=>item.id!==next.id)]);
            setDirty(!stored);
            if(stored && wantsProtocol)setProtocolOffer({caseId:next.id,analysisId:entry.id});

            setNotice(!stored
                ? 'Ответ получен, но не сохранён в браузере. Экспортируйте случай сейчас; не закрывайте страницу.'
                : value.clinicalDraft === 'generated' ? t("Черновик готов. Проверьте источники и ограничения перед решением.") : value.draft.summary);
        }
        catch (e) {
            // Previews are unverified partial tokens and never become a case result.
            // The doctor question remains in the editor (and was preserved locally).

            setNotice(request.signal.aborted ? 'Разбор остановлен. Вопрос сохранён для повторного запуска.' : e instanceof Error ? workspaceSaveError(e.message) : t("Нет соединения с сервисом."));
        }
        finally {
            analysisRequest.current = undefined;
            setBusy(false);
        }
    }
    async function storeTransition(value:ClinicalCase,message:string){
      setSaving(true);try{await persistCase(value,false,true);if(value.status==='closed')clearCaseTransfers(sessionStorage,value.id);setCurrent(value);setCases(await readCases(true));setDirty(false);setNotice(message);return true;}catch{setDirty(true);setNotice('Сохранение не удалось. Скачайте документ перед закрытием.');return false;}finally{setSaving(false);}
    }
    async function finishCase(){if(!current||busy||saving)return;try{
      const next=finishClinicalCase({...current,workspaceDraft:latestDraft.current?.workspaceDraft},eventDrafts.decision,current.events.some(event=>event.id===editingEvent&&event.kind==='decision')?editingEvent:undefined);
      if(await storeTransition(next,'Случай завершён и сохранён. Решение врача можно скачать.')){setEventDrafts(value=>({...value,decision:''}));setEditingEvent(undefined);}
    }catch(error){setNotice(error instanceof Error?error.message:'Не удалось завершить случай.');}}
    async function moveToTrash(value:ClinicalCase,restore=false){if(busy||saving)return;
      setSaving(true);try{await setCaseTrashed(value.id,restore);if(!restore)clearCaseTransfers(sessionStorage,value.id);setCases(await readCases(true));if(current?.id===value.id){setCurrent(null);setDirty(false);setEventDrafts(EMPTY_EVENT_DRAFTS);setCaseQuestion('');}setNotice(restore?'Случай восстановлен.':'Случай перемещён в корзину. Его можно восстановить.');}catch{setNotice('Не удалось изменить корзину.');}finally{setSaving(false);}
    }
    function addEvent(andAnalyze = false) {
        if (!current || !eventText.trim())
            return;
        if(editingCurrent&&editingEvent){const next=reviseCaseEvent(current,editingEvent,eventText);void storeTransition(next,'Правка сохранена. Предыдущий текст доступен в истории правок.').then(saved=>{if(saved){setEditingEvent(undefined);setEventDrafts(value=>({...value,[eventKind]:''}));}});return;}
        const at=new Date().toISOString();
        const events: Event[] = [...current.events, { id: crypto.randomUUID(), at, kind:eventKind, text: eventText.trim() }];
        const snapshot:ClinicalCase={...current,events,updated:at};
        setCurrent(snapshot);
        setDirty(true);
        setEventDrafts(value => ({...value,[eventKind]:''}));
        if (andAnalyze) {
          const requestQuestion=caseQuestion.trim()||
            (eventKind==='note'
              ? 'Динамика: что изменилось с учётом новых данных и как это влияет на дальнейшую тактику?'
              : 'Оцените последствия нового решения врача для дальнейшего ведения.');
          setCaseQuestion(requestQuestion);
          // The observation/decision is a real physician event, but the extra
          // AI question is NOT committed until a completed response arrives.
          void analyze(snapshot,task,false,'analysis',requestQuestion);
        }
    }
    const dynamicsFiles=tab==='followup'&&current?newDynamicsFiles(current):[];
    const dynamicsNotes=current?pendingObservations(current):[];
    const followupSaving=useRef(false);
    async function saveFollowup(){
        if(!current||busy||saving||uploading||followupSaving.current||current.status!=='active')return null;
        followupSaving.current=true;setSaving(true);
        try{await flushDraft();const next=await saveCaseFollowup({...current,workspaceDraft:latestDraft.current?.workspaceDraft},eventDrafts.note);
          setCurrent(next);setCases(old=>[next,...old.filter(value=>value.id!==next.id)]);setEventDrafts(old=>({...old,note:''}));setDirty(false);setNotice(t('Дополнение сохранено без анализа.'));return next;
        }catch{setNotice(t('Не удалось сохранить дополнение. Текст сохранён в черновике; проверьте случай.'));return null;}
        finally{followupSaving.current=false;setSaving(false);}
    }
    async function analyzeDynamics(withCouncil=false){
        if(!current||!canAnalyze||editingCurrent||(!caseQuestion.trim()&&!eventDrafts.note.trim()&&!dynamicsNotes.length&&!dynamicsFiles.length))return;
        const snapshot=eventDrafts.note.trim()?await saveFollowup():current;
        if(!snapshot)return;
        const dynamics={startedAt:new Date().toISOString(),files:newDynamicsFiles(snapshot).map(file=>file.name)};
        void analyze(snapshot,task,withCouncil,withCouncil?'council':'analysis',caseQuestion.trim()||goalQuestion,dynamics);
    }
    const previousQuestion=current?.events.slice().reverse().find(event=>event.kind==='question')?.text;
    const councilQuestion=(current?.analyses[0]?.kind==='summary'?'':previousQuestion)||current?.question||'Разберите клинические данные случая и предложите следующий шаг.';
    function askCase(kind:'question'|'council'|'summary') {
        if(!current||!canAnalyze)return;
        const doctorQuestion=(caseQuestion||(!current.analyses.length?current.question:'')).trim();
        const summary='Резюме всей дискуссии: сопоставьте результаты, новые данные и разногласия. Укажите выводы, следующий шаг и оставшиеся вопросы. Подготовьте проект решения врача.';
        const question=kind==='summary'?summary:
          doctorQuestion||goalQuestion||(kind==='council'?councilQuestion:'');
        if(!hasCaseAnalysisInput(current,question,goalQuestion,eventDrafts.note))return;
        void analyze(current,kind==='summary'?'management':task,kind==='council',kind,question);
    }
    const latestCompleted=current?latestCaseSummary(current)?.analysis:undefined;
    const decisionSuggestion=latestCompleted?{analysisId:latestCompleted.id,at:latestCompleted.at,text:decisionDraftFrom(latestCompleted)}:current?.decisionDraft;
    function contextFields(){return current&&<><label>{t('Название случая')}<input disabled={busy} value={current.title} onChange={event=>update({title:event.target.value})}/></label><label>{t('Жалобы, анамнез и данные осмотра')}<textarea className={styles.clinicalContextInput} rows={7} disabled={busy} value={current.context} placeholder={t('Возраст, симптомы и сроки, анамнез, препараты и дозы, аллергии, жизненные показатели…')} onChange={event=>update({context:event.target.value})}/></label></>;}
    function chooseGoal(next:typeof goal){setGoal(next);if(!current)return;const entered=[eventDrafts.note,caseQuestion||(!current.analyses.length?current.question:'')].filter(Boolean).join('\n');if(!entered.trim())setCaseQuestion(next==='clinical'?c('diagnosisPrompt'):next==='workup'?c('workupPrompt'):next==='management'?c('managementPrompt'):'');}
    function runControls(dynamics=false){if(!current)return null;const ready=dynamics?Boolean(caseQuestion.trim()||eventDrafts.note.trim()||dynamicsNotes.length||dynamicsFiles.length):Boolean(currentTurnPlan&&caseComposerReady(current,caseQuestion,eventDrafts.note,currentTurnPlan))||Boolean(caseQuestion.trim()||eventDrafts.note.trim())||Boolean(current.discussionFocus?.length);return <div className={styles.runControls}>
      <p className={styles.focusNotice}>{current.discussionFocus?.length?c('selected')+' · '+current.discussionFocus.length:c('all')}{Boolean(current.discussionFocus?.length)&&<button type="button" disabled={busy} onClick={()=>update({discussionFocus:[]})}>{c('clear')}</button>}</p>
      <div className={styles.runToolbar}>
       <button className={styles.primary} disabled={!canAnalyze||!ready} onClick={()=>dynamics?void analyzeDynamics():askCase('question')}>{dynamics?t('Разобрать обновление'):t(nextTurn==='discussion'?'Отправить вопрос':nextTurn==='materials'?'Разобрать новые материалы':'Обычный разбор')}</button>
       <button disabled={!canAnalyze||!ready} onClick={()=>dynamics?void analyzeDynamics(true):askCase('council')}>{t('Консилиум')}</button>
       <label>{t('Модель заключения')}<select disabled={busy||trainingLocked} value={training?'haiku':clinicalModel} onChange={event=>{const model=event.target.value;if(model==='haiku'||model==='sonnet'||model==='opus')update({analysisModel:model});setTraining(model==='haiku');if(model==='sonnet'||model==='opus')setClinicalModel(model);}}><option value="haiku">Haiku · {t('учебный режим')}</option><option value="sonnet">Sonnet</option><option value="opus">Opus</option></select></label>
       {busy&&<button type="button" onClick={()=>analysisRequest.current?.abort()}>{t('Остановить разбор')}</button>}
      </div>
      <p className={styles.runHint} role="status">{busy?t(runStage):ready?c('ready'):c('needsInput')}</p>
      <details><summary>{t('Варианты разбора')}</summary><p>{c('councilHint')} {t(training?'Учебный консилиум: до 5 платных вызовов одной Haiku. Это разные перспективы одной модели, не независимые мнения.':'Консилиум подключает несколько моделей к тому же вопросу. До 5 платных вызовов, стоимость зависит от объёма запроса.')}</p>
        {!training&&<details style={{marginTop:8}} data-testid="council-model-technical"><summary>{t("Роли и модели консилиума")}</summary><p className={styles.muted} style={{fontSize:14,margin:'6px 0'}} data-testid="council-model-roster">
          {t('План консилиума (до запуска, без оплаты): гипотезы — ')+councilSpecialtyLabel(councilPlan.lead,language)+t(' / Gemini 4 Argon; обследования — ')+councilSpecialtyLabel(councilPlan.secondary,language)+t(' / GPT-6.1 Sol; критик — Claude Opus 5.5; безопасность лекарств — Claude Sonnet 5.5; итог — Claude Opus 5.5. Модель Gemini может измениться по тарифной политике. Реальные модели после ответа указаны в отчёте.')}
        </p></details>}
      {current.analyses.length>0&&<button disabled={!canAnalyze} onClick={()=>void analyze(current,task,false,'analysis',caseQuestion.trim()||previousQuestion||current.question,undefined,true)}>{t('Повторно обработать все материалы')}</button>}</details>
      {busy&&runCase===current.id&&<div role="status"><strong>{t('Разбор вопроса идёт')}</strong><progress aria-label={t('Разбор вопроса идёт')}/></div>}
      {runCase===current.id&&atlasMessage&&<p role="status">{t(atlasMessage)}</p>}
      {runCase===current.id&&atlasReference&&<details><summary>{t('Пример для сравнения')}</summary><img src={atlasReference.image} alt={t('ЭКГ и найденный фрагмент атласа')} style={{maxWidth:'100%'}}/></details>}
    </div>;}
    const changeCase = async (value: ClinicalCase | null) => {
        if(home && value){router.push(`/workspace?case=${encodeURIComponent(value.id)}`);return;}
        if(busy||uploading||saving)return;
        setSaving(true);
        try{
          await flushDraft();
          const saved=await readCases(true);
          const target=value?saved.find(item=>item.id===value.id&&!item.deletedAt):null;
          if(value&&!target)throw Error('case_unavailable');
          const draft=workspaceEditorDraft(target??null);
          setCases(saved);setCurrent(target??null);setRunCase('');setProtocolOffer(null);
          setDirty(false);
          setTab(CASE_SECTIONS.some(item=>item.id===draft.tab)?draft.tab as CaseSection:'context');
          setEventDrafts({note:draft.note,decision:draft.decision});setEditingEvent(undefined);
          setCaseQuestion(draft.question);setNotice('');
          const next=target?`/workspace?case=${encodeURIComponent(target.id)}`:'/workspace';
          if(location.pathname+location.search!==next)window.history.pushState(window.history.state,'',next);
          window.scrollTo({top:0,behavior:'instant'});
        }catch{
          setNotice('Не удалось сохранить изменения. Останьтесь в случае и повторите сохранение.');
        }finally{setSaving(false);}
    };
    const noticeBox = notice && <div role="status" className={styles.notice}>{t(notice)}<button aria-label={t("Закрыть уведомление")} onClick={() => setNotice('')}>×</button></div>;
    if(storageAvailable&&!workspaceLoaded)return <main><p role="status">{t('Проверяем локальное хранилище…')}</p></main>;
    return <div className={styles.shell} onClickCapture={event=>{const link=(event.target as HTMLElement).closest('a');if(!link||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target==='_blank')return;const url=new URL(link.href,location.href);if(url.origin!==location.origin||url.pathname==='/workspace')return;
       if(url.pathname==='/'){event.preventDefault();event.stopPropagation();void navigateWithCase('/');return;}
       if(['/workbench','/radiology','/ecg','/images','/ultrasound','/sonopus','/genetics','/protocol','/drug-checker','/drug-labels','/guidelines','/library','/scanner','/calculators','/link-collection','/hub','/translator','/consult','/billing'].some(path=>url.pathname===path||url.pathname.startsWith(path+'/'))){
           event.preventDefault();event.stopPropagation();
           if(current&&!current.deletedAt&&!link.closest('aside')&&section==='cases'&&!['/translator','/consult','/billing'].includes(url.pathname))url.searchParams.set('case',current.id);
           void openMaterial(url.pathname+url.search+url.hash,link.dataset.guidelineHandoff);
       }
    }}>
  <aside className={styles.sidebar}>
   <Link className={styles.brand} href="/">✳ <span>concilium<small>DOCTOR OPUS</small></span></Link>
   <p className={styles.navLabel}>{t("РАБОЧЕЕ ПРОСТРАНСТВО")}</p>
   {home ? <button type="button" aria-label={t("Помощник Doctor Opus")} onClick={()=>{goToSection('cases');requestAnimationFrame(()=>document.getElementById('doctor-opus-assistant')?.scrollIntoView({block:'start',behavior:'smooth'}));}}>✳ <span>{t("Помощник Doctor Opus")}</span></button> :
    <Link className={styles.sidebarConsult} href="/help" aria-label={t("Инструкция для врача")}><span aria-hidden="true">✳</span><span>{t("Помощник Doctor Opus")}</span></Link>}
   <Link className={styles.sidebarConsult} aria-label={t("Спросить специалиста")} href="/consult"><span aria-hidden="true">◌</span><span>{t("Спросить специалиста")}</span></Link>
   {home ? <Link className={styles.sidebarConsult} href="/workspace" aria-label={t("Клинические случаи")}><span aria-hidden="true">▤</span><span>{t("Клинические случаи")}</span></Link> : <button aria-label={t("Клинические случаи")} aria-pressed={section==='cases'} className={section === 'cases' ? styles.active : ''} onClick={() => goToSection('cases')}>▤ <span>{t("Клинические случаи")}</span><small>{cases.filter(value=>!value.deletedAt).length}</small></button>}
   <button aria-label={t("Модули анализа")} aria-pressed={section==='modules'} className={section === 'modules' ? styles.active : ''} onClick={() => goToSection('modules')}>◈ <span>{t("Модули анализа")}</span></button>
   <button aria-label={t("Инструкция для врача")} onClick={() => setHelpOpen(true)}>ⓘ <span>{t("Инструкция для врача")}</span></button>
   <Link className={styles.sidebarConsult} href={current?moduleHref('hub',current.id):'/hub'} aria-label="Intelligence Hub"><span aria-hidden="true">◇</span><span>Intelligence Hub</span></Link>
   <Link className={styles.sidebarConsult} href="/billing" aria-label={t("Тариф и оплата")}><span aria-hidden="true">◈</span><span>{t("Тариф и оплата")}</span></Link><Link className={styles.sidebarConsult} href="/library" aria-label={t('Личная библиотека')}><span aria-hidden="true">▤</span><span>{t('Личная библиотека')}</span></Link><div className={styles.sideBottom}><span className={styles.dot}/>{t("Локальное рабочее место")}<p>{t("Исследовательская версия")}<br />{t("Решение принимает врач")}</p><Link href={current?moduleHref('workbench',current.id):'/workbench'}>{t("Расширенная станция ↗")}</Link></div>
  </aside>
  <div className={styles.main}>
   <header className={styles.top}>{!home && <Link href="/">← {t("Главная")}</Link>}<button type="button" className={helpStyles.helpButton} onClick={()=>setHelpOpen(true)}>ⓘ {t("Инструкция для врача")}</button><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><LanguageSwitcher/><label style={{ margin: 0 }}>{t('Язык ответа')} <select aria-label="Answer language" value={answerLocale} onChange={event => { const next = parseLocale(event.target.value); setAnswerLocale(next); localStorage.setItem('concilium-answer-language', next); }}>{LOCALES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</select></label></div><span>{t("Рабочее место врача")}<b>/ {section === 'cases' ? (home ? t("Главная") : t("Случаи")) : section === 'modules' ? t("Модули") : t("Руководство")}</b></span><span className={styles.status}>{configured===false?t("○ ИИ не подключён"):null}</span></header>
   <main className={styles.content}>
   {(!current || section !== 'cases') && noticeBox}
   {home && section === 'cases' && <>
    <div className={styles.heading}><h1>{t("Рабочее место врача")}</h1><Link className={styles.primary} href="/workspace">{t("Клинические случаи")} ↗</Link></div>
    <PhysicianTaskAssistant analysisMode={training?'training':'clinical'}/>
    <ProductGuide onStart={create}/>
   </>}
   {!home && section === 'cases' && !current && <>
    <div className={styles.heading}><div><h1>{t("Клинические случаи")}</h1><p>{t("Создайте новый клинический случай или откройте сохранённый.")}</p></div><button className={styles.primary} onClick={create}>{t("＋ Новый случай")}</button></div>
    {cases.length===0&&<FirstCaseIntro onStart={create} onHelp={()=>setHelpOpen(true)}/>}
    {storageAvailable&&<PortableCaseImport onImported={async()=>{setCases(await readCases(true));}}/>}
    {storageAvailable&&<>
    <div className={styles.listHead}><h2>{t(showTrash?'Корзина':'Мои случаи')}<small>{cases.filter(value=>Boolean(value.deletedAt)===showTrash).length}</small></h2><button onClick={()=>setShowTrash(value=>!value)}>{t(showTrash?'← Мои случаи':'🗑 Корзина')}</button><input aria-label={t("Поиск случаев")} placeholder={t("Поиск по названию и контексту…")} value={search} onChange={e => setSearch(e.target.value)}/></div>
    {showTrash&&<p>{t('Случаи в корзине сохраняются в этом браузере и восстанавливаются без файла и пароля. Файл нужен для переноса или резервной копии. Очистка данных браузера удаляет и корзину.')}</p>}
    {!cases.length ? <div className={styles.empty}><span>▤</span><h3>{t("Здесь начнётся история случая")}</h3><p>{t("Создайте клинический случай и добавьте обезличенные материалы.")}<br />{t("Сохранённые случаи доступны в этом браузере.")}</p><button onClick={create}>{t("Создать первый случай →")}</button></div> : <div className={styles.caseList}>{cases.filter(c=>Boolean(c.deletedAt)===showTrash).filter(c => (c.title + ' ' + c.context + ' ' + (c.privatePatient?.name??'') + ' ' + (c.privatePatient?.identifiers??'')).toLowerCase().includes(search.toLowerCase())).map(c => <div className={styles.caseListRow} key={c.id}><button disabled={Boolean(c.deletedAt)} onClick={() => changeCase(c)}><span className={styles.caseIcon}>▤</span><span><strong>{caseTitle(c,t('Без названия'))}</strong><small>{date(c.updated)} · {c.files.length} {t("материалов ·")} {c.analyses.length} {t("разборов")}</small></span><span className={styles.pill}>{c.status === 'active' ? t("В работе") : t("Завершён")}</span><b>↗</b></button><button type="button" disabled={saving} aria-label={`${t(c.deletedAt?'Восстановить случай':'В корзину')} ${caseTitle(c,t('Без названия'))}`} onClick={()=>void moveToTrash(c,Boolean(c.deletedAt))}>{t(c.deletedAt?'Восстановить':'🗑')}</button></div>)}</div>}
    </>}
   </>}
   {section === 'cases' && current && <>
    <button className={styles.back} disabled={busy||uploading||saving} onClick={() => changeCase(null)}>{t("← Все случаи")}</button>
    <div className={styles.heading}><div><p className={styles.eyebrow}>{t("СЛУЧАЙ ·")}{current.id.slice(0, 8)} {dirty ? t("· СОХРАНЯЕМ") : ''}</p><h1>{caseTitle(current,t('Новый клинический случай'))}</h1><p>{t("Создан")} {date(current.created)} · {current.status === 'active' ? t("В работе") : t("Завершён")}</p></div><details><summary>{t("Действия со случаем")}</summary><div className={styles.actions}><button disabled={busy} onClick={() => download(exportCase(current), `case-${current.id.slice(0, 8)}.md`, 'text/markdown')}>{t("↓ Экспорт")}</button><button disabled={busy} onClick={()=>void downloadDocx(current.title||t("Протокол осмотра"),exportCase(current),answerLocale).catch(()=>setNotice(t("Не удалось создать DOCX")))}>{t("Бланк DOCX")}</button>{current.analyses[0]?.result.clinicalDraft==='generated'?<button type="button" className={styles.primary} disabled={busy} onClick={()=>setProtocolOffer({caseId:current.id,analysisId:current.analyses[0].id})}>{t("Протокол осмотра")}</button>:<Link className={styles.primary} href={`/protocol/case?case=${encodeURIComponent(current.id)}&locale=${encodeURIComponent(answerLocale)}`} onClick={event=>{if(dirty||!cases.some(item=>item.id===current.id)){event.preventDefault();void save().then(saved=>{if(saved)router.push(`/protocol/case?case=${encodeURIComponent(current.id)}&locale=${encodeURIComponent(answerLocale)}`);});}}}>{t("Протокол осмотра")}</Link>}<button type="button" disabled={busy||uploading||saving||current.status!=='active'} onClick={()=>void openExistingAmbientFromCase()}>{t("Записать приём")}</button><Link href={moduleHref('radiology',current.id)} onClick={event=>{if(dirty){event.preventDefault();void save().then(saved=>{if(saved)router.push(moduleHref('radiology',current.id));});}}}>{t("Opus Radiology")}</Link><button className={styles.primary} disabled={busy || uploading} onClick={() => void save()}>{t("Сохранить случай")}</button></div></details></div>
    <details><summary>{t("Экспорт и хранение")}</summary>
    <PortableCaseExport key={current.id} caseId={current.id} beforeExport={async()=>{const ok=await save();if(ok)await flushDraft();return ok;}}/>
    <button type="button" disabled={busy||saving} onClick={()=>void moveToTrash(current)}>{t('Переместить случай в корзину')}</button>
    </details>{protocolOffer?.caseId===current.id&&current.analyses[0]?.id===protocolOffer.analysisId&&<ProtocolLanguageOffer disabled={busy||saving} onDismiss={()=>setProtocolOffer(null)} onChoose={languages=>{void openMaterial(protocolLanguageHref(current.id,languages)).then(opened=>{if(opened)setProtocolOffer(null);});}}/>}{current.events.filter(e=>e.kind==='question'&&e.id.startsWith('consult-question-')).slice(-1).map(e=><section id="consult-handoff" tabIndex={-1} key={e.id} className={styles.notice} aria-label={t('Вопрос из консультации')}><div><h2>{t('Вопрос из консультации')}</h2><p style={{whiteSpace:'pre-wrap'}}>{e.text}</p><button type="button" disabled={busy||current.status==='closed'} onClick={()=>setCaseQuestion(e.text)}>{t('Использовать для следующего разбора')}</button></div></section>)}<CaseSavedModuleResults record={current} focusRecent={typeof window!=='undefined'&&window.location.hash==='#saved-results'} formatDate={date}/><CaseResultsSummary record={current}/>{current.status==='closed'&&<section className={styles.notice}><div><strong>{t('Случай завершён и доступен для скачивания')}</strong><p>{t('Чтобы изменить решение или продолжить обсуждение, верните случай в работу. Предыдущий текст решения сохранится в истории правок.')}</p><div className={styles.actions}><button disabled={saving} onClick={()=>void downloadDocx(caseTitle(current,t('Решение врача')),decisionDocument(current),answerLocale)}>{t('Скачать решение DOCX')}</button><button onClick={()=>download(exportCase(current),`case-${current.id.slice(0,8)}.md`,'text/markdown')}>{t('Скачать всю историю')}</button><button disabled={saving} onClick={()=>void storeTransition({...current,status:'active',closedAt:undefined,updated:new Date().toISOString()},'Случай возвращён в работу.')}>{t('Вернуть в работу')}</button></div></div></section>}

    <details className={privacyStyles.localPatient}><summary>{t('Данные пациента · только локально')}</summary><p>{t('Эти поля сохраняются вместе со случаем только в этом браузере. Используйте их для связи кода случая с пациентом. Они не включаются в запросы моделям.')}</p>{(['name','birthDate','identifiers','dates'] as const).map((field,index)=><label key={field}>{t(['ФИО пациента','Дата рождения','Контакты и идентификаторы','Точные даты исследований'][index])}<input disabled={busy} type={field==='birthDate'?'date':'text'} value={current.privatePatient?.[field]??''} onChange={e=>update({privatePatient:{name:'',birthDate:'',identifiers:'',dates:'',...current.privatePatient,[field]:e.target.value}})}/></label>)}</details>

    <nav ref={caseNav} className={styles.actions} aria-label={t("Разделы случая")}>
      {(['context','followup','decision'] as const).map((id,i)=><button key={id} data-case-section={id} disabled={busy} aria-current={(id==='context'?mainView:tab===id)?'page':undefined} onClick={()=>goToTab(id)}>{t(['Клинический разбор','Дополнить случай','Решение врача'][i])}</button>)}
    </nav>
    {(!runCase||runCase!==current.id||!mainView)&&noticeBox}
    <div className={styles.caseGrid}><section id="case-section-content" className={styles.panel}>{mainView&&<>
      {!current.analyses.length&&contextFields()}
      {current.analyses.length>0&&<CaseFeed currentVersions={currentTurnPlan?.versions} onUseDecision={analysis=>{setEventDrafts(previous=>({...previous,decision:appendDecisionProposal(previous.decision,decisionDraftFrom(analysis))}));goToTab('decision');}} value={current} busy={busy} initialEditor={contextFields()} onDecision={()=>goToTab('decision')} onFocus={(id,checked)=>update({discussionFocus:checked?[...new Set([...(current.discussionFocus??[]),id])]:(current.discussionFocus??[]).filter(value=>value!==id)})}/>}
      <CaseStudyComparison key={current.id+'-compare'} value={current} versions={currentTurnPlan?.versions} disabled={busy||current.status==='closed'} onDiscuss={(before,after)=>{const question=c('comparisonQuestion')+'\n1. '+before.source+'\n2. '+after.source;setCaseQuestion(previous=>previous.includes(question)?previous:[previous.trim(),question].filter(Boolean).join('\n\n'));update({discussionFocus:[...new Set([before.analysisId,after.analysisId].filter((id):id is string=>Boolean(id)))]});requestAnimationFrame(()=>document.getElementById('case-composer')?.scrollIntoView({block:'start',behavior:'smooth'}));}}/>
      <section id="case-composer" className={styles.caseComposer} aria-label={t('Вопрос врача')}>
       <h2>{current.analyses.length?c('next'):t('Вопрос врача')}</h2>
       <div className={styles.questionHints}>{(['clinical','workup','management'] as const).map((kind,index)=><button type="button" key={kind} disabled={busy} onClick={()=>chooseGoal(kind)}>{t(['Диагноз','План обследований','Лечебная тактика'][index])}</button>)}</div>
        <label>{t(current.analyses.length?'Дополнить случай или задать вопрос':'Вопрос врача')}
          <textarea rows={3} disabled={busy||current.status==='closed'}
            value={current.analyses.length?[eventDrafts.note,caseQuestion].filter(Boolean).join('\n\n'):caseQuestion||current.question}
            placeholder={goalQuestion||t(current.analyses.length?'Что изменилось или что нужно уточнить?':'Что нужно выяснить по этому случаю?')}
            onChange={event=>{
              if(current.analyses.length){
                setEventDrafts(previous=>({...previous,note:''}));
                setCaseQuestion(event.target.value);
              }else if(caseQuestion)setCaseQuestion(event.target.value);
              else update({question:event.target.value});
            }}/>
        </label>
        {uploading&&<p role="status">{t('Подготавливаем материалы…')}</p>}
        <CaseVoiceInput key={current.id+'-voice-question'} onUsage={receipt=>{setCurrent(value=>value?.id===current.id?{...value,speechReceipts:[...(value.speechReceipts??[]),receipt],updated:new Date().toISOString()}:value);setDirty(true);}} disabled={busy||uploading||current.status==='closed'} onText={text=>setCaseQuestion(previous=>[(previous||(!current.analyses.length?current.question:'')).trim(),text].filter(Boolean).join('\n'))}/>
       {runControls()}
      </section>
      <section className={styles.composerMaterials} aria-label={c('materialOptions')}>
       <header className={styles.materialsHeading}><h2>{c('materialOptions')}</h2><span>{current.files.length+(current.library?.length??0)}</span></header><p className={styles.materialsHint}>{c('materialsHint')}</p>
       <div><h3>{t("Исследования и документы")}</h3><details><summary>{c('supportedFormats')}</summary><p className={styles.muted}>{t("PDF, DOCX, XLSX, TXT, CSV, XML, JSON, VCF, JPG/PNG/WebP, TIFF, DICOM, ZIP, цифровая ЭКГ, короткое аудио и видео. До 24 МБ на файл. DICOM для Opus Radiology — до 64 МБ на файл. До 40 МБ на запрос с учётом подготовки и кодирования. Книги до 250 МБ добавляйте в Личную библиотеку.")}</p></details><div hidden={!mainView}><CaseMaterialIntake key={current.id} caseId={current.id} disabled={busy||uploading||current.status==='closed'} onFiles={files=>addFiles(files)}/></div><p className={styles.muted}>{t('По кнопке разбора исследования обрабатываются внутри случая. Проверьте подготовленные материалы один раз перед отправкой. Для DICOM оцениваются только доступные кадры; ограничения будут в ответе.')}</p><div className={styles.actions}>

      <button type="button" disabled={busy||uploading||saving} onClick={()=>void openMaterial(moduleHref('scanner',current.id))}>{t('Открыть папку приёма файлов')}</button>
    </div><p className={styles.muted}>{t('Рекомендации можно найти по теме случая. Для загруженных книг и руководств используйте Личную библиотеку.')}</p>
    <div className={styles.materialsList}>{renderMaterialRows(current,current.files)}</div><>{current.files.filter(f=>/\.vcf(?:\.gz)?$/i.test(f.name)).map(f=><GeneticExtraction key={f.sha256} file={f}/>)}</>
        <h3>{t("Книги, руководства и ссылки")}</h3><div className={styles.actions}><button disabled={busy||saving} onClick={openGuidelinesForCase}>{t('Подобрать рекомендации')}</button><button disabled={busy||saving} onClick={()=>void openMaterial(moduleHref('library',current.id))}>{t('Личная библиотека')}</button><button disabled={busy||saving} onClick={()=>void openMaterial(moduleHref('link-collection',current.id)+'&lookup=1')}>{t('Поиск публикаций и ссылки')}</button></div><ul>{caseSourceLinks(current.events).map(url=><li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{url}</a> · {t(current.library?.some(file=>file.referenceSource?.url===url)?'Аннотация':'Только ссылка')}</li>)}</ul><p>{t("Ссылка не означает, что документ прочитан.")}</p><details className={helpStyles.referencePanel} onToggle={event=>setLibraryPickerOpen(event.currentTarget.open)}><summary>{t("Выбрать источник из библиотеки")}</summary>{libraryPickerOpen&&<LibrarySuggestions caseId={current.id} allowImport renderSelectedBook={book=><EcgAtlas key={book.id} book={book} files={current.files} locale={answerLocale} training={training} disabled={busy||uploading||current.status==='closed'}/>} onOptionsChange={setLibraryOptions} key={current.id} context={caseLibraryContext(current)} query={caseLibraryQuery(current,caseQuestion)} onSelectionChange={(files,question)=>setSelectedLibrary({caseId:current.id,question,files})} disabled={busy||uploading||current.status==='closed'}/>}{libraryOptions.enabled&&selectedLibrary.files.length>0&&
          <button type="button" disabled={busy||uploading||saving||current.status==='closed'} onClick={()=>void pinLibraryPages()}>{t('Закрепить выбранные страницы в случае')}</button>}</details>
        {current.library?.map((file, i) => <div className={styles.fileRow} key={file.sha256}><span>{file.name} · {t(file.referenceSource?.kind==='abstract'?'Аннотация':'Фрагмент прикреплён')}</span><label><input type="checkbox" checked={file.includeInAnalysis!==false} disabled={busy} onChange={e=>update({library:current.library?.map((f,j)=>j===i?{...f,includeInAnalysis:e.target.checked}:f)})}/>{t('Будет использован в разборе')}</label><button disabled={busy} onClick={() => update({ library: current.library?.filter((_, j) => j !== i) })}>{t("Удалить")}</button></div>)}

        <div hidden={!mainView}><details><summary>{t('Препараты и взаимодействия')}</summary><CaseMedicationPanel key={current.id} value={current} disabled={busy||current.status==='closed'} onCurrentChange={currentMedications=>update({currentMedications})} onLabelsChange={drugLabels=>update({drugLabels})} onSaveReview={async(id,text)=>{
          const latest=latestDraft.current;
          if(!latest||latest.id!==current.id||latest.status!=='active'||latest.deletedAt)return false;
          if(latest.events.some(event=>event.id===id))return true;
          await flushDraft();
          const saved=await saveCaseToolNote(latest.id,id,text);
          setCurrent(value=>value?.id===saved.id?{...value,events:saved.events,updated:saved.updated}:value);
          return true;
        }}/></details></div>

</div>
      </section>
      {latestCompleted&&<div className={styles.actions}><button type="button" disabled={busy} onClick={()=>goToTab('decision')}>{c('summary')}</button><ProtocolExtensionLink caseId={current.id}/></div>}
      {runCase===current.id&&noticeBox}<CaseUsage value={current}/>
    </>}
    {(tab === 'followup' || tab === 'decision') && <>{tab==='followup'&&current.analyses.length>0&&<CaseFeed currentVersions={currentTurnPlan?.versions} onUseDecision={analysis=>{setEventDrafts(previous=>({...previous,decision:appendDecisionProposal(previous.decision,decisionDraftFrom(analysis))}));goToTab('decision');}} value={current} busy={busy} initialEditor={contextFields()} onDecision={()=>goToTab('decision')} onFocus={(id,checked)=>update({discussionFocus:checked?[...new Set([...(current.discussionFocus??[]),id])]:(current.discussionFocus??[]).filter(value=>value!==id)})}/>} {tab==='decision'&&<div className={styles.decisionDraft}><h3>{t('Проект решения по резюме')}</h3>{decisionSuggestion?<><p>{t('Это предложение модели. Перенесите его в поле ниже, проверьте и отредактируйте перед добавлением записи.')}</p>{current.analyses[0]?.id!==decisionSuggestion.analysisId&&<p role="status">{t('После этого резюме появились новые этапы. Обновите резюме перед решением.')}</p>}<details><summary>{t('Посмотреть проект и уточняющие вопросы')}</summary><pre>{decisionSuggestion.text}</pre></details><button disabled={busy||current.status==='closed'} onClick={()=>setEventDrafts(value=>({...value,decision:decisionSuggestion!.text}))}>{t('Взять за основу и редактировать')}</button></>:<p>{c('needsInput')}</p>}</div>}<h2>{tab === 'followup' ? t("Дополнить случай") : t("Решение лечащего врача")}</h2><p className={styles.muted}>{tab === 'followup' ? t("Добавьте наблюдение, файлы обследований или и то и другое.") : t("Зафиксируйте принятый план, изменения к черновику и сроки контроля. Запись не является электронной подписью.")}</p><textarea rows={7} disabled={busy||saving} aria-label={t("Новая запись")} readOnly={current.status==='closed'} value={eventText} onChange={e => {const text=e.target.value;setEventDrafts(value=>({...value,[eventKind]:text}));}} placeholder={tab === 'followup' ? t("Что изменилось с предыдущего визита?") : t("Ваше решение и обоснование…")}/>{tab==='followup'&&!editingCurrent&&<>
      <label>{t('Вопрос врача')}<textarea rows={3} disabled={busy||current.status==='closed'} value={caseQuestion} placeholder={c('next')} onChange={event=>setCaseQuestion(event.target.value)}/></label>{runControls(true)}
      <CaseMaterialIntake caseId={current.id} disabled={busy||uploading||saving||current.status==='closed'} onFiles={files=>addFiles(files)}/>
      {uploading&&<p role="status">{t('Подготавливаем материалы…')}</p>}
      <details><summary>{t('Цель разбора')}</summary><select aria-label={t('Цель разбора')} value={goal} disabled={busy} onChange={event=>setGoal(event.target.value as typeof goal)}><option value="question">{t('Ответить на вопрос')}</option><option value="clinical">{t('Диагноз')}</option><option value="workup">{t('План обследований')}</option><option value="management">{t('Лечебная тактика')}</option></select></details>
      {dynamicsNotes.length>0&&<p role="status">{t('Ожидает разбора')} · {dynamicsNotes.length}</p>}
      {dynamicsFiles.length>0&&<section aria-label={t('Файлы для разбора в динамике')}>{renderMaterialRows(current,dynamicsFiles)}</section>}
    </>}
    <div className={styles.actions}>{(tab==='decision'||editingCurrent)&&<button disabled={busy||saving||current.status==='closed'||!eventText.trim()} onClick={()=>addEvent()}>{t(editingCurrent?'Сохранить правку':'Добавить запись')}</button>}{tab==='followup'&&!editingCurrent&&<button disabled={busy||saving||uploading||current.status==='closed'||(!eventText.trim()&&!dynamicsFiles.length)} onClick={()=>void saveFollowup()}>{t('Сохранить дополнение')}</button>}{editingCurrent&&<button onClick={()=>{setEditingEvent(undefined);setEventDrafts(value=>({...value,[eventKind]:''}));}}>{t('Отменить правку')}</button>}</div><div className={styles.timeline}>{current.events.filter(e => e.kind === eventKind).slice().reverse().map(e => <article key={e.id}><small>{date(e.at)}{e.editedAt?' · '+t('Изменено')+' '+date(e.editedAt):''}</small><p>{e.text}</p><button disabled={busy||current.status==='closed'} onClick={()=>{setEditingEvent(e.id);setEventDrafts(value=>({...value,[eventKind]:e.text}));}}>{t('Редактировать запись')}</button>{e.revisions?.length?<details><summary>{t('История правок')} · {e.revisions.length}</summary>{e.revisions.map((revision,index)=><section key={index}><small>{date(revision.at)}</small><p>{revision.text}</p></section>)}</details>:null}</article>)}</div>{tab==='decision'&&<><CaseDecisionNote caseId={current.id} text={eventText} disabled={busy||saving||current.status==='closed'} beforeOpen={flushDraft} onBusy={setBusy}/><button type="button" disabled={busy||!eventText.trim()} onClick={()=>void downloadDocx(t('Решение врача'),eventText,answerLocale)}>{t('Скачать решение DOCX')}</button><CaseUsage value={current}/></>}{tab==='decision'&&current.status==='active'&&<button className={styles.primary} disabled={busy||saving} onClick={()=>void finishCase()}>{t('Завершить и сохранить случай')}</button>}{tab === 'decision' && <label>{t("Статус случая")}<select disabled={busy} value={current.status} onChange={e => {if(e.target.value==='closed')void finishCase();else void storeTransition({...current,status:'active',closedAt:undefined,updated:new Date().toISOString()},'Случай возвращён в работу.');}}><option value="active">{t("В работе")}</option><option value="closed">{t("Завершён")}</option></select></label>}</>}

    </section></div>
   </>}
   {section === 'modules' && <><div className={styles.heading}><div><p className={styles.eyebrow}>{t("ИНСТРУМЕНТЫ DOCTOR OPUS")}</p><h1>{t("Одна задача. Разные инструменты.")}</h1><p>{t("Реальные возможности и границы подключённых компонентов.")}</p></div><Link className={styles.primary} href={current?moduleHref('workbench',current.id):'/workbench'}>{t("Открыть станцию ↗")}</Link></div>{[false,true].map(extra=><section key={String(extra)}>{extra&&<h2>{t('Дополнительные инструменты')}</h2>}<div className={styles.moduleGrid}>{modules.filter(([, , , href])=>(href==='/protocol'||href==='/translator')===extra).map(([name,formats,description,href])=><article className={styles.panel} key={name}><h2>{href==='/drug-labels'?medicationCopy(language).title:t(name)}</h2><strong>{t(formats)}</strong><p>{href==='/drug-labels'?medicationCopy(language).market:t(description)}</p><Link href={current&&href!=='/translator'?moduleHref(href.slice(1),current.id):href}>{t('Перейти к инструментам →')}</Link></article>)}</div></section>)}</>}
   </main><PhysicianHelp open={helpOpen} onClose={()=>setHelpOpen(false)}/><footer className={styles.footer}>CONCILIUM / DOCTOR OPUS <span>{t("Клиническое мышление с опорой на данные")}</span></footer>
  </div>
 </div>;
}
