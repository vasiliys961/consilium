"use client";
import {useEffect,useRef,useState} from 'react';
import {LocalizedUi} from './ConciliumBridge';
import StudyPrivacyReview from './StudyPrivacyReview';
import type {DicomSeries} from '../lib/dicom-series';
import type {VisionPrivacyPacket} from '../lib/vision-privacy';
import {MAX_PRIVACY_PIXELS} from '../lib/vision-privacy';
import {decodeDicomPreview} from '../lib/dicom-lite';
import {singleImageReport} from '../lib/single-image-report';
import {radiologyReportLanguage,type RadiologyReportLanguage} from '../lib/report-language';
import type {SanitizedModelReview} from '../lib/sanitized-cloud-review';
import {reviewedConnectionReady,reviewedConnectionNotice} from '../lib/reviewed-connection-notice';

/** Existing primary reader, one reviewed DICOM image, one paid request.
 * No overview pass, budget/model forms, additional reader, or synthesis call.
 */
export default function SingleDicomAnalysis({series,files,onOpenSlice}:{series:DicomSeries;files:ReadonlyMap<string,File>;onOpenSlice:(id:string)=>void}){
 const [report,setReport]=useState(''),[busy,setBusy]=useState(false);
 const [reportLanguage,setReportLanguage]=useState<RadiologyReportLanguage>('ru');
 const attempted=useRef(false),delivered=useRef(false),controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{if(report&&!delivered.current){delivered.current=true;window.dispatchEvent(new Event('concilium.report-ready'));}},[report]);
 async function prepare(_index:number,signal:AbortSignal){
  if(series.members.length!==1||!['CT','MR'].includes(series.modality))throw Error('Нужно одно изображение КТ или МРТ.');
  const file=files.get(series.members[0].id);
  if(!file||file.size>6*1024*1024)throw Error('Исходное изображение недоступно или превышает безопасный размер.');
  signal.throwIfAborted();
  try{return [(await decodeDicomPreview(file,{maxPixels:MAX_PRIVACY_PIXELS})).url];}
  catch{const {decodeCornerstoneVisionPreview}=await import('../lib/cornerstone-vision-preview');return [await decodeCornerstoneVisionPreview(file,MAX_PRIVACY_PIXELS,signal)];}
 }
 async function analyze(packets:VisionPrivacyPacket[]){
  if(attempted.current)return;
  if(packets.length!==1||packets[0].frames.length!==1)throw Error('Разрешено одно проверенное изображение.');
  const c=new AbortController();controller.current=c;setBusy(true);
  let failure='Описание не получено. Повторный платный запрос автоматически не выполняется.';
  try{
   const probe=await fetch('/api/ai/deidentified-openrouter-review',{cache:'no-store',credentials:'same-origin',signal:c.signal});
   const ready=probe.ok?await probe.json():null;
   if(!reviewedConnectionReady(ready)){failure=reviewedConnectionNotice(ready);throw Error(failure);}
   attempted.current=true;
   const response=await fetch('/api/ai/deidentified-openrouter-review',{method:'POST',credentials:'same-origin',signal:c.signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({packet:packets[0],singleReader:true,
     acknowledgeClinicianLawfulDisclosure:true,acknowledgeProviderHealthDataTerms:true,
     acknowledgePixelIdentityReviewed:true,acknowledgeOnePaidCall:true})});
   if(!response.ok){
    const reason:Record<number,string>={
     400:'Сервер отклонил проверенную копию снимка.',
     401:'Не удалось подтвердить локальный доступ к анализу.',
     409:'Эта копия снимка уже была отправлена.',
     429:'Разбор уже выполняется или достигнут лимит запросов.',
     502:'Сервер не смог получить или подтвердить ответ модели.',
     503:'Анализ на сервере недоступен.',
    };
    const detail=response.status===502?await response.json().catch(()=>null):null;
    const diagnostic:Record<string,string>={
     invalid_completion:'Ответ модели отсутствует, оборван или отклонён.',
     invalid_json:'Полученный ответ не удалось разобрать как JSON.',
     frame_binding:'Ответ модели ссылается на другой снимок или не подтверждает проверенный кадр.',
     observation_format:'Формат наблюдений в ответе модели не прошёл проверку. Описание не сохранено.',
     frame_contract:'Ответ модели не соответствует проверенному срезу или формату наблюдений.',
     report_contract:'Описание модели не прошло проверку структуры заключения.',
     provider_http:'Провайдер модели отклонил запрос.',
     timeout:'Истекло время ожидания ответа модели.',
    };
    const message=typeof detail?.error==='string'&&Object.hasOwn(diagnostic,detail.error)?diagnostic[detail.error]:reason[response.status];
    const upstream=detail?.error==='provider_http'&&Number.isInteger(detail.upstreamStatus)?' Статус провайдера: '+detail.upstreamStatus+'.':'';
    failure=(message??'Описание не получено.')+' HTTP '+response.status+'.'+upstream+' Автоматического повторного запроса нет.';
    throw Error(failure);
   }
   const result=await response.json() as SanitizedModelReview;c.signal.throwIfAborted();
   if(result.callsAttempted!==1||result.results.length!==1||result.results[0].review.reviewedImageIds.length!==1||
    !result.opusSynthesis?.summary?.trim()||result.sourceFrames?.length!==1||result.sourceFrames[0].imageId!==packets[0].frames[0].frameId||
    result.results[0].review.reviewedImageIds[0]!==packets[0].frames[0].frameId||result.sourceFrames[0].reviewedPixelSha256!==packets[0].frames[0].sha256)
    { failure='Не удалось связать полученное описание с проверенной копией снимка. Автоматического повторного запроса нет.'; throw Error(failure); }
   const language=radiologyReportLanguage(result.outputLanguage);
   setReportLanguage(language);setReport(singleImageReport(result.opusSynthesis.summary,language));
  }catch{if(!c.signal.aborted)throw Error(failure);}
  finally{if(!c.signal.aborted)setBusy(false);}
 }
 return <section className="reviewed-study">
  <h2><LocalizedUi value={"Описание изображения"}/></h2>
  {!report&&<StudyPrivacyReview compact count={1} modality={series.modality as 'CT'|'MR'} load={prepare} onReady={analyze}
   onOpenSlice={onOpenSlice} sourceIds={[[series.members[0].id]]} sourceNumbers={[[1]]} canRelease={true}
   sendLabel="Получить описание" submissionBlocked={attempted.current}/>}
  {busy&&<p role="status"><LocalizedUi value={"Формируется описание изображения…"}/></p>}
  {report&&<label><LocalizedUi value={"Предварительное заключение · проверьте и отредактируйте"}/><textarea data-concilium-report="true" data-concilium-report-language={reportLanguage} lang={reportLanguage} dir={reportLanguage==='ar'?'rtl':'ltr'} rows={18} style={{width:'100%'}} value={report} onChange={e=>setReport(e.target.value)}/></label>}
 </section>;
}
