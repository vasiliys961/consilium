'use client';
import {confirmCaseModuleSaved} from '@/lib/case-module-window';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {useEffect,useRef,useState} from 'react';
import {useGuidelineCaseWorkspace} from '@/app/components/use-guideline-case-workspace';
import {guidelineResultFromResponse} from '@/lib/guideline-case-return';
import {saveCaseToolNote} from '@/lib/case-tool-note';
import {referenceEventId,validReference} from '@/lib/reference-types';
import {caseTitle} from '@/lib/casebook';
import {reviewBeforeSending} from '@/lib/privacy-client';
import {downloadDocx} from '@/lib/download-docx';
import {useWorkspaceLanguage} from '@/app/components/workspace-language';
import {LanguageSwitcher} from '@/app/components/language-switcher';
import {WORKSPACE_LANGUAGES,type WorkspaceLanguage} from '@/lib/workspace-i18n';
import {guidelineUi} from '@/lib/guideline-ui';
import {guidelineLocalePolicy} from '@/lib/guideline-locale-policy';
import type {GuidelineMode} from '@/lib/parent-guideline-search';

const specialtyChoices:readonly [string,string][]=[
 ['Кардиология','Cardiology'],['Пульмонология','Pulmonology'],['Неврология','Neurology'],
 ['Эндокринология','Endocrinology'],['Гастроэнтерология','Gastroenterology'],
 ['Нефрология','Nephrology'],['Ревматология','Rheumatology'],['Онкология','Oncology'],
 ['Инфекционные болезни','Infectious diseases'],['Педиатрия','Pediatrics'],
 ['Акушерство и гинекология','Obstetrics and gynecology'],
 ['Хирургия','Surgery'],['Анестезиология и реаниматология','Anesthesiology and critical care']
];
export default function ClinicalGuidelines(){
 const {language,t:workspaceT}=useWorkspaceLanguage();
 const t=(key:Parameters<typeof guidelineUi>[1])=>guidelineUi(language,key);
 const legacy=(ru:string,_en:string)=>workspaceT(ru);
 const workspace=useGuidelineCaseWorkspace(language);
 const {draft,setDraft,cases,selected,current,ready,locked,busy,setBusy,saving,notice,setNotice,handoff,setHandoff,changeCase,flush,acceptResult,saveResult,createFromResult,navigate}=workspace;
 const {query,specialty,mode,answerLanguage,matchInterface,result}=draft;
 const [editing,setEditing]=useState(false);
 const [savingLink,setSavingLink]=useState(false);
 async function saveSource(title:string,href:string){
  if(!selected||locked||savingLink||current?.status==='closed')return;
  const source=validReference({title,url:href,source:'manual'});
  if(!source)return;
  setSavingLink(true);setNotice('');
  try{
   await flush();
   await saveCaseToolNote(selected,await referenceEventId(source),[
    legacy('Руководство для проверки · выбрано врачом','Guideline for review · selected by the physician'),
    source.title,source.url,
   ].join('\n'));
   confirmCaseModuleSaved(selected);
   setNotice(legacy('Ссылка добавлена в случай.','Link added to the case.'));
  }catch{setNotice(legacy('Не удалось добавить ссылку в случай.','Unable to add the link to the case.'));}
  finally{setSavingLink(false);}
 }
 const requestRef=useRef<AbortController>();
 const setQuery=(query:string)=>setDraft(old=>({...old,query}));
 const setSpecialty=(specialty:string)=>setDraft(old=>({...old,specialty}));
 const setMode=(mode:GuidelineMode)=>setDraft(old=>({...old,mode}));
 const setAnswerLanguage=(answerLanguage:WorkspaceLanguage)=>setDraft(old=>({...old,answerLanguage}));
 const setMatchInterface=(matchInterface:boolean)=>setDraft(old=>({...old,matchInterface}));
 useEffect(()=>{if(ready&&matchInterface&&current?.status!=='closed')setAnswerLanguage(language);},[language,matchInterface,ready,selected]);
 useEffect(()=>{setEditing(false);},[selected,result?.id]);
 useEffect(()=>()=>requestRef.current?.abort(),[]);
 const readOnly=current?.status==='closed';
 const policy=guidelineLocalePolicy(answerLanguage);
 async function search(){
  if(!ready||locked||readOnly||query.trim().length<3)return;
  const request=new AbortController();requestRef.current=request;
  setBusy(true);setNotice('');setEditing(false);
  try{
   await flush();
   const reviewed=await reviewBeforeSending({
    text:query.trim(),task:'evidence',locale:answerLanguage,sourceLocale:language,
    retain:false,externalSearch:mode==='online'
   });
   const response=await fetch('/api/protocols/search',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({...reviewed,modelMode:mode,specialty}),signal:request.signal
   });
   if(!response.ok){
    const data=await response.json().catch(()=>({error:'unknown'}));
    const reason=String(data.error??'unknown');
    const errors:Record<string,string>={
     'openrouter_not_configured':legacy('В Preview не задан OPENROUTER_API_KEY.','OPENROUTER_API_KEY is not configured.'),
     'guideline_truncated':legacy('Ответ модели был обрезан. Можно повторить позднее или выбрать «Подробно».','The model response was truncated. Retry later or use in-depth mode.'),
     'guideline_provider_error':legacy('Провайдер модели не выполнил запрос. Это не означает, что рекомендации отсутствуют.','The model provider failed. This does not mean guidelines do not exist.'),
     'guideline_payment_required':legacy('Провайдер отклонил запрос по балансу. Проверь OpenRouter.','Provider rejected the request due to billing. Check OpenRouter balance.'),
     'guideline_invalid_response':legacy('Модель вернула пустой или неподходящий ответ.','Model returned empty or invalid content.'),
     'privacy_review_required':legacy('Необходимо подтвердить проверку обезличивания.','Privacy review is required.'),
    };
    throw Error(errors[reason]??legacy('Ошибка получения рекомендаций ('+reason+').','Guideline search failed ('+reason+').'));
   }
   const data=guidelineResultFromResponse(await response.json(),{topic:reviewed.text??query.trim(),specialty,language:answerLanguage,caseId:selected||undefined});
   if(!request.signal.aborted)await acceptResult(data);
  }catch(error){if(!request.signal.aborted)setNotice(error instanceof Error?error.message:legacy('Ошибка запроса.','Search error.'));}
  finally{requestRef.current=undefined;setBusy(false);}
 }
 async function share(){
  if(!result)return;
  try{if(navigator.share)await navigator.share({title:result.topic,text:result.text});
   else{await navigator.clipboard.writeText(result.text);setNotice(legacy('Скопировано для отправки.','Copied for sharing.'));}}
  catch{setNotice(legacy('Отправка отменена.','Sharing canceled.'));}
 }
 return <main onClickCapture={navigate} className="module-page" style={{maxWidth:1080,margin:'auto',padding:28,lineHeight:1.6}}>
  <p><Link href={selected?`/workspace?case=${encodeURIComponent(selected)}`:'/workspace'}>← {t('back')}</Link></p>
  <LanguageSwitcher disabled={locked}/>
  <h1>📚 {t('title')}</h1>
  <p>{t('intro')}</p>
  <label>{t('pickCase')}<select aria-label={t('pickCase')} disabled={!ready||locked} value={selected} onChange={event=>void changeCase(event.target.value)}>
   <option value="">{t('standalone')}</option>{cases.map(value=><option key={value.id} value={value.id}>{caseTitle(value,value.id.slice(0,8))}</option>)}
  </select></label>
  {readOnly&&<p role="status">{t('caseClosed')}</p>}
  {handoff&&<section aria-label={legacy('Источники из клинического разбора','Sources from case review')} style={{padding:14,border:'1px solid #c4d1c7',borderRadius:8}}>
   <h2>{legacy('Тема из клинического случая','Topic from the clinical case')}</h2>
   <p>{legacy('Тема заполнена локально. Проверьте и обезличьте её перед поиском; ссылки ниже только для просмотра, автоматически в запрос модели не отправляются.','Topic is filled locally. Review and de-identify it before searching; references below are for review only and are not automatically sent to the model.')}</p>
   {handoff.sources.length>0?<ul>{handoff.sources.map((s,i)=><li key={i}>{s.url?<a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>:s.title}</li>)}</ul>:null}
   <button type="button" disabled={locked||readOnly} onClick={()=>{setHandoff(null);setQuery('');}}>{legacy('Очистить переданную тему','Clear imported topic')}</button>
  </section>}
  <section style={{padding:20,background:'#fcfdfb',border:'1px solid #c4d1c7',borderRadius:10,margin:'18px 0'}}>
   <label>{t('specialty')}
    <select disabled={!ready||locked||readOnly} value={specialty} onChange={e=>setSpecialty(e.target.value)}>
     <option value="">{t('any')}</option>
     {specialtyChoices.map(([ru,en])=><option key={ru} value={ru}>{workspaceT(ru)}</option>)}
    </select>
   </label>
   <label>{t('topic')}
    <textarea rows={3} maxLength={550} disabled={!ready||locked||readOnly} value={query}
     onChange={e=>setQuery(e.target.value)}
     onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();void search();}}}
     placeholder={workspaceT('Например: плеврит, пневмония')}/>
   </label>
   <label>{t('output')}
    <select disabled={!ready||locked||readOnly} value={answerLanguage} onChange={e=>{setAnswerLanguage(e.target.value as WorkspaceLanguage);setMatchInterface(false);}}>
     {WORKSPACE_LANGUAGES.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}
    </select>
   </label>
   <label style={{display:'flex',gap:8,alignItems:'center',marginBottom:8}}>
    <input type="checkbox" disabled={!ready||locked||readOnly} checked={matchInterface}
     onChange={e=>{setMatchInterface(e.target.checked);if(e.target.checked)setAnswerLanguage(language);}}/>
    {t('same')}
   </label>
   <p><strong>{t('geo')}: </strong>{policy.regionLabel}</p>
   <p><small>{legacy('Основные международные рекомендации США и Европы + национальные источники выбранного языка. Язык не всегда определяет страну пациента.','International US/European guidance plus relevant national-language authorities. Language alone does not identify the patient’s jurisdiction.')} {policy.localAuthorities.join(' · ')}</small></p>
   <p><strong>{t('depth')}</strong></p>
   <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:9}}>
    {(['standard','detailed','online'] as const).map(value=><button type="button" key={value} disabled={!ready||locked||readOnly} aria-pressed={mode===value}
     onClick={()=>setMode(value)} style={{border:'1px solid #8c9c90',background:mode===value?'#20543d':'#edf3ee',color:mode===value?'#fff':'#1c3b2d',borderRadius:6,padding:'9px 12px'}}>{t(value)}</button>)}
   </div>
   <p><small>{mode==='online'
    ?legacy('Sonar выполняет онлайн-поиск. Проверь, что приведённые ссылки действительно подтверждают рекомендации.','Sonar searches online. Verify that linked sources support the clinical advice.')
    :legacy('Стандарт — Gemini Flash; подробный разбор — Sonnet. В этих режимах актуальность документов не проверяется через интернет.','Standard uses Gemini Flash; detailed uses Sonnet. Neither mode independently verifies live documents.')}</small></p>
   <button disabled={!ready||locked||readOnly||query.trim().length<3} onClick={()=>void search()}>{busy?t('searching'):t('search')}</button>
   <p><small>{legacy('Перед отправкой — проверка обезличивания. Запросы могут расходовать API-баланс.','Privacy review precedes external model requests, which may incur API charges.')}</small></p>
  </section>
  {notice&&<p role="status">{workspaceT(notice)}</p>}
  {result&&<section style={{padding:22,background:'white',border:'1px solid #d2ded6',borderRadius:9}}>
   <h2>{t('result')}</h2><p><strong>{result.topic}</strong></p>
   {!selected&&<button type="button" disabled={locked||!result.text.trim()} onClick={()=>void createFromResult()}>{saving?t('saving'):t('newCase')}</button>}
   {selected&&<><button type="button" disabled={locked||readOnly||!result.text.trim()} onClick={()=>void saveResult()}>{saving?t('saving'):t('save')}</button><p><small>{t('referenceHint')}</small></p></>}
   <details><summary>{t('details')}</summary><p><small>{t('model')}: {result.model} · {t('cost')}: {'$'+result.estimatedUsd.toFixed(5)} · {result.inputTokens+result.outputTokens} tokens · {WORKSPACE_LANGUAGES.find(item=>item.code===result.language)?.name}</small></p></details>
   {editing?<label>{t('edit')}<textarea rows={24} disabled={locked||readOnly} value={result.text} dir={result.language==='ar'?'rtl':'auto'}
    onChange={e=>setDraft(old=>({...old,result:old.result&&({...old.result,text:e.target.value})}))}/></label>:
    <article className="clinical-guideline-markdown" dir={result.language==='ar'?'rtl':'auto'}
     style={{whiteSpace:'normal',lineHeight:1.75}}><ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      a:({href,children})=>{
       const title=typeof children==='string'?children:href??'';
       return <><a href={href} target="_blank" rel="noreferrer">{children}</a>{selected&&!readOnly&&validReference({title,url:href,source:'manual'})&&
        <> <button type="button" disabled={locked||savingLink} onClick={()=>void saveSource(title,href!)}>{legacy('Добавить ссылку в случай','Add link to case')}</button></>}</>;
      }
     }}>{result.text}</ReactMarkdown></article>}
   <div style={{display:'flex',flexWrap:'wrap',gap:10,marginTop:20}}>
    <button type="button" disabled={locked||readOnly} onClick={()=>setEditing(prev=>!prev)}>{editing?t('preview'):t('edit')}</button>
    <button type="button" onClick={()=>void downloadDocx(result.topic,result.text,result.language).catch(()=>setNotice('DOCX failed'))}>DOCX</button>
    <button type="button" onClick={()=>window.print()}>{t('print')}</button>
    <button type="button" onClick={()=>void share()}>{t('share')}</button>
    <button type="button" onClick={()=>void navigator.clipboard.writeText(result.text).then(()=>setNotice(legacy('Скопировано','Copied'))).catch(()=>setNotice('Clipboard unavailable'))}>{t('copy')}</button>
   </div>
   <p><small>{t('disclaimer')}</small></p>
  </section>}
  {!busy&&!result&&<section>
   <h3>{t('examples')}</h3>
   <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
    {['Плеврит','Острый коронарный синдром','Декомпенсация сердечной недостаточности','Фибрилляция предсердий','Внебольничная пневмония'].map(item=><button type="button" disabled={locked||readOnly} key={item} onClick={()=>setQuery(item)}>{item}</button>)}
   </div>
  </section>}
 </main>;
}
