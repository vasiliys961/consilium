import {textFromVcfGzip} from '../packages/genomics/vcf.ts';
import {auditClinicalOcrText,ocrReviewSummary} from '../packages/docs/ocr-audit.ts';
import type { CaseFile } from './conductor.ts';
import { bytesFromBase64 } from '../packages/ecg/open.ts';
import { textFromPdf } from '../packages/docs/pdf.ts';
import { renderPdfPages, extractPdfText, ocrScannedPdf } from '../packages/docs/pdf-pages.ts';
import { parseTiff } from "../packages/radiology/tiff.ts";
import { parseDicom,dicomLabel } from '../packages/radiology/dicom.ts';
import { encodeDataUrl } from '../packages/intake/raster.ts';
import { catalogZip } from '../packages/intake/zip.ts';
export async function prepareServerFiles(files:readonly CaseFile[]):Promise<CaseFile[]> {
 const prepared:CaseFile[]=[];
 for(const file of files) {
  const lower=file.name.toLowerCase();const bytes=file.binary?bytesFromBase64(file.binary):null;
  if(file.frames?.length){prepared.push({...file,frames:undefined,image:undefined,clip:undefined,plane:undefined,intakeNote:`Выбраны ${Math.min(file.frames.length,3)} кадра видео. Это выборочный обзор, не анализ всей видеопоследовательности и не измерение функции.`});prepared.push(...file.frames.slice(0,3).map((frame,i)=>({name:`${file.name}/frame-${i+1}-at-${frame.time.toFixed(2)}s.jpg`,image:frame.image,parent:file.name,clientId:file.clientId,imageProfile:file.imageProfile})));continue;}
  if(/\.(tif|tiff)$/.test(lower)&&bytes&&!file.image){try{const decoded=parseTiff(bytes);prepared.push({...file,image:encodeDataUrl({width:decoded.width,height:decoded.height,data:new Uint8Array(decoded.pixels),kind:'jpeg'}),intakeNote:'Открыт один кадр TIFF; другие страницы не оценены.'});continue;}catch{prepared.push({...file,intakeNote:'TIFF не декодирован. Сжатый или многокадровый вариант может не поддерживаться.'});continue;}}
  if(lower.endsWith('.vcf.gz')&&bytes&&!file.text){const text=await textFromVcfGzip(bytes);prepared.push({...file,...(text?{text}:{intakeNote:'VCF.GZ не распакован: повреждённый файл или превышен предел извлечения.'})});continue;}
  if(lower.endsWith('.zip') && bytes) {
   const entries=catalogZip(bytes,'full');let total=0;let expanded=0;
   for(const entry of entries.slice(0,40)) {
    if(total+entry.bytes>12_000_000)break;
    total+=entry.bytes;const data=await entry.open(4_000_000);if(!data)continue;
    // Nested archives remain explicit unsupported artifacts, never recursively expanded.
    const name=`${file.name}/${entry.name}`;const ext=entry.name.toLowerCase();
    const member:CaseFile={name,bytes:data.length,clientId:file.clientId,imageProfile:file.imageProfile};
    if(/\.(png|jpe?g)$/.test(ext))member.image=`data:image/${ext.endsWith('.png')?'png':'jpeg'};base64,${Buffer.from(data).toString('base64')}`;
    else if(/\.(txt|csv|json|xml|vcf)$/.test(ext))member.text=new TextDecoder().decode(data);
    else member.binary=Buffer.from(data).toString('base64');
    const children=/\.zip$/.test(ext)?[member]:await prepareServerFiles([member]);prepared.push(...children);expanded++;
   }
   prepared.push({...file,intakeNote:`Архив: раскрыто ${expanded} из ${entries.length} записей; предел 40 файлов и 12 МБ распакованных данных. Нераскрытые записи не оценивались.`});continue;
  }
  if(lower.endsWith('.pdf') && bytes) {
   // Only a PDF with the scanner's embedded signature qualifies: file names are untrusted.
   const scanner=new TextDecoder('latin1').decode(bytes.slice(0,100)).includes('% Concilium Scanner');
   // Scanner documents have no native text layer; an incoming file.text must never
   // bypass the complete-page OCR gate and falsely turn a partial scan into evidence.
   const text=scanner
    ?await ocrScannedPdf(bytes).catch(()=>null)
    :await extractPdfText(bytes).catch(()=>null) || file.text || await textFromPdf(bytes).catch(()=>null);
   if(scanner&&!text?.trim()){prepared.push({...file,binary:undefined,text:undefined,intakeNote:'OCR сканера не выполнен или отсутствует хотя бы одна страница. Передача неполного документа заблокирована; проверьте все страницы и повторите сканирование или добавьте сверенный текст.'});continue;}
   if(scanner&&text?.trim()){
    const flags=auditClinicalOcrText(text);
    prepared.push({...file,text,intakeNote:'Документ сканера: локальный OCR. '+ocrReviewSummary(flags)+' Исходные страницы не передаются модели.'});
    continue;
   }
   // ECG PDF may have header text but still needs the tracing pixels.
   if((!text?.trim()||/ecg|ekg|экг/i.test(lower)) && !/^# doctor-opus-pdf-closed/.test(text??'')) {
    const pages=await renderPdfPages(bytes);
    if(pages.length){prepared.push({...file,...(text?{text}:{}),intakeNote:`Визуально подготовлены первые ${pages.length} страницы PDF (предел 3). Остальные страницы не оценивались.`});prepared.push(...pages.map(page=>({name:`${file.name}/page-${page.page}.jpg`,image:page.image,bytes:0,parent:file.name,clientId:file.clientId,imageProfile:file.imageProfile})));continue;}
   }
   prepared.push({...file,...(text?{text}:{}),...(!text?.trim()?{intakeNote:'Текст PDF не извлечён; локальный рендер страниц недоступен или файл не открылся.'}:{})});continue;
  }
  if(/\.(dcm|dicom)$/.test(lower) && bytes && !file.image) {
   try {const decoded=parseDicom(bytes);const image=encodeDataUrl({width:decoded.window.width,height:decoded.window.height,data:new Uint8Array(decoded.pixels),kind:'jpeg'});const modality=dicomLabel(bytes)?.modality;
    const imageProfile=file.imageProfile&&file.imageProfile!=='auto'?file.imageProfile:modality==='CT'?'ct':modality==='MR'?'mri':modality==='US'?'ultrasound':'xray';
    prepared.push({...file,image,imageProfile,intakeNote:'Один несжатый кадр DICOM. Другие срезы и окна не оценивались. Это предварительное описание выбранного кадра, не заключение по всей серии и не результат детектора.'});continue;
   }catch{prepared.push({...file,intakeNote:'DICOM не декодирован: сжатый, многокадровый или неподдерживаемый файл. Изображение не оценено; отсутствие находок не означает норму.'});continue;}
  }
  prepared.push(file);
 }
 return prepared;
}
