'use client';
import {ProtocolExtensionLink} from '@/app/components/protocol-extension-link';
import {useCaseSessionGuard} from '@/app/components/case-session-guard';
import {confirmCaseModuleSaved,keepCaseModuleWindow} from '@/lib/case-module-window';
import {nativeProtocolExportCopy} from '@/lib/native-protocol-export-copy';
import {downloadDocx} from '@/lib/download-docx';
import {NativeProtocolPrint} from '@/app/components/native-protocol-print';
import {requestedProtocol} from '@/lib/c11-module-overview';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {preferredInterfaceLanguage} from '@/lib/interface-language';
import {readVaultDraft,writeVaultDraft,registerVaultFlush} from '@/lib/local-vault';
import {useEffect,useRef,useState} from 'react';
import {caseTitle,readCases,openNewCase,persistCase,persistNativeProtocol,protocolSource,type ClinicalCase} from '@/lib/casebook';
import {protocolSnapshotMessage,protocolDocumentMessage,protocolExportMessage,nativeProtocolText,protocolForEdition,shouldSwitchProtocolLanguage,type ProtocolEdition} from '@/lib/protocol-bridge';
import {localOrigin} from '@/lib/local-ports';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {WORKSPACE_LANGUAGES,type WorkspaceLanguage} from '@/lib/workspace-i18n';
import {protocolLanguagePlan} from '@/lib/protocol-language-flow';
type Status={installed:boolean;running:boolean;origin:string};
type Editions=Record<ProtocolEdition,Status>;
export default function OriginalProtocolModule(){
 const {t,language,setLanguage}=useWorkspaceLanguage();const frame=useRef<HTMLIFrameElement>(null),attempted=useRef(new Set<ProtocolEdition>()),deliveredSession=useRef('');
 const [cases,setCases]=useState<ClinicalCase[]>([]),[casesLoaded,setCasesLoaded]=useState(false),[selected,setSelected]=useState(''),[edition,setEdition]=useState<ProtocolEdition>('ru'),[session,setSession]=useState(''),[status,setStatus]=useState<Editions|null>(null),[linked,setLinked]=useState(false),[hasLoaded,setHasLoaded]=useState(false),[busy,setBusy]=useState(false),[starting,setStarting]=useState(false),[notice,setNotice]=useState('');
 const [requestedDocumentId,setRequestedDocumentId]=useState('');
 const [printText,setPrintText]=useState<string|null>(null);

 useCaseSessionGuard(selected);
 const [documentLanguage,setDocumentLanguage]=useState<WorkspaceLanguage>('en');
 const [plannedLanguages,setPlannedLanguages]=useState<WorkspaceLanguage[]>([]);
 const [handoff,setHandoff]=useState<{document:Parameters<typeof persistNativeProtocol>[1];edition:ProtocolEdition;locale:WorkspaceLanguage}|null>(null);
 const [destination,setDestination]=useState('');
 const [transferring,setTransferring]=useState(false);
 const createdDestination=useRef('');
 const transferLock=useRef(false);
 async function transferProtocol(create:boolean){
  if(!handoff||transferLock.current||(!create&&!destination))return;
  transferLock.current=true;
  setTransferring(true);
  try{
   const values=await readCases();
   const target=create
    ?createdDestination.current?values.find(item=>item.id===createdDestination.current):await openNewCase(values)
    :values.find(item=>item.id===destination);
   if(!target||target.deletedAt||target.status!=='active')throw Error('Выберите открытый случай.');
   if(create)createdDestination.current=target.id;
   await persistNativeProtocol(target.id,handoff.document,handoff.edition,handoff.locale);
   if(!confirmCaseModuleSaved(target.id))window.location.assign('/workspace?case='+encodeURIComponent(target.id));
  }catch(error){setNotice(error instanceof Error?error.message:'Не удалось передать протокол.');}
  finally{setTransferring(false);transferLock.current=false;}
 }
 const sessionDrafts=useRef<Record<string,{source:string;text:string;state?:Record<string,string>}>>({});
 const [initialLanguage,setInitialLanguage]=useState<WorkspaceLanguage>('en');
 const [ambientRequested,setAmbientRequested]=useState(false);
 const current=cases.find(c=>c.id===selected),source=current?protocolSource(current):'',
  savedDocument=requestedDocumentId?requestedProtocol(current?.protocols,requestedDocumentId,documentLanguage,edition==='ru'?'ru':'global'):protocolForEdition(current?.protocols,edition,documentLanguage),
  scratch=requestedDocumentId?undefined:current?.protocolScratchByLocale?.[documentLanguage]??(edition==='ru'?current?.protocolScratch?.ru:plannedLanguages.length?undefined:current?.protocolScratch?.en),
  savedProtocol=scratch?.text??nativeProtocolText(savedDocument),active=status?.[edition],origin=active?.origin??localOrigin(edition==='ru'?'protocolRu':'protocolEn');
 const draftKey=`${selected}:${edition}:${documentLanguage}:${requestedDocumentId}`;
 const [draftReady,setDraftReady]=useState('');
 useEffect(()=>{if(!casesLoaded)return;let active=true;void readVaultDraft<{source:string;text:string;state?:Record<string,string>}>('protocol:'+draftKey).then(value=>{if(!active)return;if(value)sessionDrafts.current[draftKey]=value;setDraftReady(draftKey);}).catch(()=>setNotice('Could not restore protocol draft / Не удалось восстановить черновик протокола'));return()=>{active=false;};},[casesLoaded,draftKey]);
 useEffect(()=>{
  setSession(crypto.randomUUID());
  const params=new URLSearchParams(location.search);
  setAmbientRequested(params.get('ambient')==='1');setRequestedDocumentId(params.get('document')??'');
  const requested=WORKSPACE_LANGUAGES.find(item=>item.code===params.get('locale'))?.code??preferredInterfaceLanguage(localStorage.getItem('concilium-ui-language'),navigator.languages);
  setPlannedLanguages(params.has('locales')?protocolLanguagePlan(params):[]);
  const preferred=params.get('edition')??(requested==='ru'?'ru':'en');
  setEdition(preferred==='ru'?'ru':'en');
  setLanguage(preferred==='ru'?'ru':requested==='ru'?'en':requested);
  setDocumentLanguage(preferred==='ru'?'ru':requested==='ru'?'en':requested);setInitialLanguage(preferred==='ru'?'ru':requested==='ru'?'en':requested);
  readCases().then(values=>{setCases(values);const id=params.get('case');if(id&&values.some(c=>c.id===id))setSelected(id);setCasesLoaded(true);}).catch(()=>{setCasesLoaded(true);setNotice('Не удалось открыть список случаев.');});
 },[]);
 useEffect(()=>{let alive=true;const check=async()=>{try{const response=await fetch('/api/integrations',{cache:'no-store'});if(!response.ok)return;const value=await response.json();if(alive&&value.protocol)setStatus(value.protocol);}catch{}};void check();const timer=setInterval(check,2500);return()=>{alive=false;clearInterval(timer);};},[]);
 async function start(){setStarting(true);setNotice('');try{const response=await fetch('/api/integrations/protocol',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({edition})});if(!response.ok){setStarting(false);setNotice(t('Не удалось запустить приложение протокола.'));}}catch{setStarting(false);setNotice(t('Не удалось запустить приложение протокола.'));}}
 useEffect(()=>{if(active?.running){setStarting(false);setHasLoaded(true);}if(active?.installed&&!active.running&&!attempted.current.has(edition)){attempted.current.add(edition);void start();}},[active?.installed,active?.running,edition,session]);
 useEffect(()=>{if(!starting)return;const timer=setTimeout(()=>{setStarting(false);setNotice(t('Запуск занимает больше обычного. Можно повторить попытку.'));},45000);return()=>clearTimeout(timer);},[starting,t]);
 useEffect(()=>{if(draftReady!==draftKey||!linked||!session||!casesLoaded||deliveredSession.current===session||(requestedDocumentId&&!savedDocument))return;deliveredSession.current=session;frame.current?.contentWindow?.postMessage({type:'concilium.protocol.context',session,text:source,savedSource:sessionDrafts.current[draftKey]?.source??scratch?.source??savedDocument?.sourceSnapshot,protocol:sessionDrafts.current[draftKey]?.text??savedProtocol,state:sessionDrafts.current[draftKey]?.state??scratch?.state??savedDocument?.nativeState,format:sessionDrafts.current[draftKey]?'reasoning-draft':scratch?'reasoning-draft':savedDocument?.format,locale:documentLanguage},origin);},[linked,session,source,savedProtocol,savedDocument,scratch,origin,casesLoaded,draftKey,documentLanguage,requestedDocumentId,draftReady]);
 useEffect(()=>{const receive=(event:MessageEvent)=>{
  if(event.origin!==origin||event.source!==frame.current?.contentWindow||event.data?.session!==session)return;
  const exportRequest=protocolExportMessage(event.data,session,documentLanguage);
  if(exportRequest){if(exportRequest.format==='print')setPrintText(exportRequest.text);else void downloadDocx(nativeProtocolExportCopy(documentLanguage).title,exportRequest.text,documentLanguage).catch(()=>setNotice(nativeProtocolExportCopy(documentLanguage).downloadError));return;}
  if(event.data.type==='concilium.protocol.ready'){setLinked(true);if(edition==='en')frame.current?.contentWindow?.postMessage({type:'concilium.protocol.locale',session,locale:documentLanguage},origin);return;}
  if(event.data.type==='concilium.protocol.locale.active')return;
  const snapshot=protocolSnapshotMessage(event.data,session);
  if(snapshot){if(draftReady===draftKey){sessionDrafts.current[draftKey]=snapshot;void writeVaultDraft('protocol:'+draftKey,snapshot).catch(()=>setNotice('Protocol draft not saved / Черновик протокола не сохранён'));}return;}
  if(event.data.type==='concilium.protocol.state'){setBusy(event.data.busy===true);return;}
  const document=protocolDocumentMessage(event.data,session,edition);if(!document)return;
  if(!selected){setHandoff({document,edition,locale:documentLanguage});setDestination('');createdDestination.current='';setNotice('');return;}
  void persistNativeProtocol(selected,document,edition,documentLanguage).then(updated=>{confirmCaseModuleSaved(selected);setCases(old=>[updated,...old.filter(c=>c.id!==updated.id)]);setNotice(t('Протокол сохранён в случае.'));}).catch(error=>setNotice(error instanceof Error?error.message:t('Не удалось сохранить протокол. Текст остаётся в отдельном приложении.')));
 };window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[origin,session,selected,edition,documentLanguage,t,language,setLanguage,draftKey,draftReady]);
 useEffect(()=>registerVaultFlush(async()=>{
  if(!linked||!frame.current?.contentWindow)return;
  const snapshot=await new Promise<{source:string;text:string;state?:Record<string,string>}>((resolve,reject)=>{
   const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(Error('Не удалось сохранить черновик модуля перед блокировкой.'));},3000);
   function receive(event:MessageEvent){if(event.source!==frame.current?.contentWindow||event.origin!==origin||event.data?.session!==session||event.data?.type!=='concilium.protocol.snapshot')return;const value=event.data;if(typeof value.source!=='string'||typeof value.text!=='string'||value.source.length+value.text.length>200000)return;clearTimeout(timer);window.removeEventListener('message',receive);resolve({source:value.source,text:value.text,...(value.state&&typeof value.state==='object'&&Object.values(value.state).every(s=>typeof s==='string')&&JSON.stringify(value.state).length<=200000?{state:value.state}:{})});}
   window.addEventListener('message',receive);frame.current!.contentWindow!.postMessage({type:'concilium.protocol.snapshot.request',session},origin);
  });
  if(!snapshot.source.trim()&&!snapshot.text.trim())return;
  await writeVaultDraft('protocol:'+draftKey,snapshot);
  if(!selected)return;
  const values=await readCases(),value=values.find(c=>c.id===selected);if(!value)throw Error('Случай не найден.');await persistCase({...value,protocolScratchByLocale:{...value.protocolScratchByLocale,[documentLanguage]:{...snapshot,at:new Date().toISOString()}}});
 }),[linked,origin,session,selected,edition,documentLanguage,draftKey]);
 async function changeLanguage(next:WorkspaceLanguage){
  const nextEdition=next==='ru'?'ru':'en';
  if(busy||!shouldSwitchProtocolLanguage(next,language,edition,documentLanguage))return;
  if(next!==documentLanguage&&linked&&frame.current?.contentWindow){
   await new Promise<void>(resolve=>{
    const finish=()=>{window.removeEventListener('message',receive);clearTimeout(timer);resolve();};
    const receive=(event:MessageEvent)=>{if(event.source!==frame.current?.contentWindow||event.origin!==origin||event.data?.session!==session||event.data?.type!=='concilium.protocol.snapshot')return;const value=event.data;if(typeof value.source==='string'&&typeof value.text==='string'&&value.source.length+value.text.length<=200000)sessionDrafts.current[draftKey]={source:value.source,text:value.text,...(value.state&&typeof value.state==='object'?{state:value.state}:{})};finish();};
    const timer=setTimeout(finish,1200);window.addEventListener('message',receive);frame.current!.contentWindow!.postMessage({type:'concilium.protocol.snapshot.request',session},origin);
   });
  }
  setDocumentLanguage(next);setLanguage(next);setEdition(nextEdition);
  const page=new URL(location.href);page.searchParams.set('locale',next);page.searchParams.set('edition',nextEdition);history.replaceState(history.state,'',page.pathname+page.search);
  setStarting(false);resetSession(next);
 }
 function resetSession(nextLanguage:WorkspaceLanguage=documentLanguage){setRequestedDocumentId('');setInitialLanguage(nextLanguage);setHasLoaded(false);setSession(crypto.randomUUID());setLinked(false);setBusy(false);setNotice('');}
 return <>{printText!==null&&<NativeProtocolPrint text={printText} locale={documentLanguage} onClose={()=>setPrintText(null)}/>}<main className="module-page" style={{padding:20,fontSize:18,lineHeight:1.7}}>{handoff&&<section aria-label={t('Передача готового протокола')}>
  <h2>{t('Передать протокол в случай')}</h2>
  <label>{t('Открытый случай')} <select disabled={transferring} value={destination} onChange={event=>setDestination(event.target.value)}>
    <option value="">{t('Выберите случай')}</option>
    {cases.filter(item=>item.status==='active'&&!item.deletedAt).map(item=><option key={item.id} value={item.id}>{caseTitle(item,item.id.slice(0,8))}</option>)}
  </select></label>
  <button type="button" disabled={transferring||!destination} onClick={()=>void transferProtocol(false)}>{t('Добавить в случай')}</button>
  <button type="button" disabled={transferring} onClick={()=>void transferProtocol(true)}>{t('Создать случай из протокола')}</button>
  <button type="button" disabled={transferring} onClick={()=>setHandoff(null)}>{t('Отмена')}</button>
 </section>}<nav style={{display:'flex',gap:20,flexWrap:'wrap'}}><a href="/workspace">← {t('Клинические случаи')}</a><a href={`/protocol/structured${selected?'?case='+encodeURIComponent(selected):''}`} onClick={event=>{const href=keepCaseModuleWindow(event.currentTarget.href);if(href.includes('returnCase=')){event.preventDefault();window.location.assign(href);}}}>{t('Краткий редактор Concilium')}</a></nav><h1>{t('Протокол приёма · отдельное приложение')}</h1>{plannedLanguages.length>1&&<section aria-label={t('Языковые версии протокола')} style={{border:'1px solid #a9b8b3',padding:14,margin:'12px 0',borderRadius:8}}><strong>{t('Языковые версии протокола')}</strong><p>{t('Сохранённый клинический разбор повторно не запускается. Создавайте и сохраняйте отдельную версию в каждом языке; формирование текста в модуле может стоить денег.')}</p><div style={{display:'flex',gap:10,flexWrap:'wrap'}}>{plannedLanguages.map(code=><button key={code} type="button" disabled={busy} aria-pressed={documentLanguage===code} onClick={()=>void changeLanguage(code)}>{WORKSPACE_LANGUAGES.find(x=>x.code===code)?.name} · {protocolForEdition(current?.protocols,code==='ru'?'ru':'en',code)?t('Сохранён'):t('Не создан')}</button>)}</div></section>}<p>{edition==='ru'?t('Создайте протокол приёма по шаблону: введите текст или продиктуйте, проверьте и скачайте DOCX.'):t('Составьте клинический черновик, дополните его и подготовьте итоговую запись SOAP на выбранном языке.')}</p><ProtocolExtensionLink caseId={selected}/><LanguageSwitcher disabled={busy} onChange={next=>void changeLanguage(next)}/><div style={{display:'flex',gap:18,flexWrap:'wrap',alignItems:'start'}}><label>{t('Сохранение результата')}<select value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);resetSession();}}><option value="">{t('Работать отдельно')}</option>{cases.map(c=><option key={c.id} value={c.id}>{caseTitle(c,c.id.slice(0,8))}</option>)}</select></label></div><p className="module-hint">{t('Работайте отдельно или выберите случай: его данные станут контекстом исследования, а результат можно будет сохранить в его истории.')}</p><p>{t('Проверьте протокол в приложении ниже и нажмите его кнопку сохранения в Concilium. Смена случая или версии начинает новый сеанс; сначала сохраните свою работу.')}</p>{!selected&&<p>{t('Без выбранного случая можно работать отдельно и скачивать документы. Для сохранения в Concilium выберите случай.')}</p>}{notice&&<p role="status" style={{background:'#e9f2e7',padding:14}}>{t(notice)}</p>}{requestedDocumentId&&current&&!savedDocument&&<p role="alert">{t("Выбранный документ не найден в этом случае и языке.")}</p>}{!active?.running&&<p>{!status?t('Проверяем подключение'):starting?t('Запускаем исходное приложение…'):active?.installed?<button onClick={()=>void start()}>{t('Открыть приложение протокола')}</button>:t('Исходное приложение этой версии не установлено.')}</p>}{(active?.running||hasLoaded)&&session&&<><p><a href={`${origin}/protocol?protocolLocale=${edition==='ru'?'ru':documentLanguage}`} target="_blank" rel="noreferrer">{t('Открыть отдельным окном ↗')}</a></p><iframe key={session} ref={frame} title={t('Исходное приложение протокола')} src={`${origin}/protocol?conciliumSession=${session}&protocolLocale=${edition==='ru'?'ru':initialLanguage}&conciliumOrigin=${encodeURIComponent(typeof window!=='undefined'?window.location.origin:'http://127.0.0.1:3107')}&conciliumAmbient=${ambientRequested?'1':'0'}`} allow="microphone" style={{width:'100%',height:'90vh',minHeight:900,border:'1px solid #c9bba8',borderRadius:6,background:'#e7e0d4'}}/></>}</main></>;
}
